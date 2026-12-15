#!/usr/bin/env python3
"""Offline review-package compiler. Never writes school records or infers saved IDs.

Input is a PRIVATE source folder; see docs/broadsheets/photo-review-format.md.
Standard library only. Source text is manual photo reading, not OCR confidence.
"""
import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import zipfile

SUBJECTS = (
    ('al_quran', "Al-Qur'an", 'halqah'),
    ('al_arabiyyah', 'Al-Arabiyyah', 'halqah'),
    ('at_tahdhib', 'At-Tahdhib', 'halqah'),
    ('english', 'English', 'conventional'),
    ('mathematics', 'Mathematics', 'conventional'),
    ('basic_science', 'Basic Science', 'conventional'),
)
COMPONENTS = ('ca1', 'ca2', 'exam')
NULLS = {'_': 'blank', '-': 'dash', '?': 'unreadable'}


def number(token):
    if token in NULLS:
        return None
    if not re.fullmatch(r'-?\d+(?:\.\d+)?', token):
        raise ValueError(f'Invalid numeric token: {token!r}')
    return float(token) if '.' in token else int(token)


def placement(raw):
    if raw in NULLS:
        return {'raw': None, 'className': None, 'arm': None, 'existingClassId': None}
    compact = raw.upper().replace('.', '').replace(' ', '')
    m = re.fullmatch(r'(?:BASIC|B)(\d+)([A-Z]*)', compact)
    n = re.fullmatch(r'(?:NURSERY|NUR|N)(\d+)', compact)
    j = re.fullmatch(r'JSS(\d+)', compact)
    if m:
        cls, arm = f'Basic {m[1]}', m[2] or None
    elif n:
        cls, arm = f'Nursery {n[1]}', None
    elif j:
        cls, arm = f'JSS {j[1]}', None
    else:
        raise ValueError(f'Unrecognised class label; review explicitly: {raw!r}')
    return {'raw': raw, 'className': cls, 'arm': arm, 'existingClassId': None}


def read_tsv(path):
    with path.open(encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f, delimiter='\t'))


def csv_text(rows, fields):
    out = io.StringIO(newline='')
    writer = csv.DictWriter(out, fieldnames=fields, lineterminator='\n')
    writer.writeheader()
    # Explicit nulls, including CSV numeric fields. Never silently turn null into 0.
    for row in rows:
        writer.writerow({k: 'null' if row.get(k) is None else row.get(k, '') for k in fields})
    return out.getvalue()


def compile_package(source, archive=None):
    cfg = json.loads((source / 'package.json').read_text())
    pages = read_tsv(source / 'pages.tsv')
    by_code = {p['code']: p for p in pages}
    if len(by_code) != len(pages):
        raise ValueError('Duplicate page code')
    if len({p['filename'] for p in pages}) != len(pages):
        raise ValueError('Duplicate inventory filename')
    canonical = cfg['canonicalPages']
    repeats = cfg.get('repeatViews', {})
    if any(code.startswith('r') for code in canonical):
        raise ValueError('Reference forms cannot become canonical exam rosters')
    unprinted = set(cfg.get('unprintedRowPages', []))
    if len(set(canonical)) != len(canonical) or set(canonical) & set(repeats):
        raise ValueError('A page cannot be both canonical and excluded repeat')
    for old, new in repeats.items():
        if by_code[old]['group'] != by_code[new]['group'] or new not in canonical:
            raise ValueError('Repeat view must refer to a canonical page in the same group')
    if {p.stem for p in source.glob('*.psv')} != set(canonical):
        raise ValueError('Canonical source files and configured page list differ')

    review = []

    def issue(page, row, name, field, code, detail, proposed=None):
        item = {'filename': page['filename'], 'halqah': page['group'], 'learner_row': row,
                'learner_name': name, 'field': field, 'code': code,
                'uncertainty': detail, 'proposed_reading': proposed, 'status': 'open'}
        review.append(item)
        return item

    for r in read_tsv(source / 'review.tsv'):
        issue(by_code[r['code']], r['row'], None, r['field'], r['code_type'],
              r['uncertainty'], r['proposed_reading'] or None)

    groups = {}
    flat = []
    score_records = []
    absence = []
    seen = set()
    for code in canonical:
        page = by_code[code]
        gid = page['group']
        if page['sex'] not in ('Male', 'Female'):
            raise ValueError('Canonical exam page needs an explicit reviewed sex label')
        if gid not in groups:
            titles = list(dict.fromkeys(p['exact_name'] for p in pages
                                       if p['group'] == gid and p['exact_name']
                                       and not p['code'].startswith('r')))
            groups[gid] = {'sourceGroupKey': gid, 'existingHalqahId': None,
                           'exactSheetNames': titles, 'proposedDisplayName': cfg['proposedNames'][gid],
                           'sex': page['sex'], 'teachers': [], 'learners': [],
                           'replacementApproved': False, 'reviewStatus': 'blocked-pending-human-review'}
        group = groups[gid]
        if group['sex'] != page['sex']:
            raise ValueError('Never combine male and female groups')
        for teacher in filter(None, page['teachers'].split('|')):
            if not any(t['nameAsRead'] == teacher for t in group['teachers']):
                group['teachers'].append({'nameAsRead': teacher, 'existingStaffId': None,
                                          'sourceFilename': page['filename'], 'approved': False})
        lines = (source / f'{code}.psv').read_text().splitlines()
        for physical, line in enumerate(lines, 1):
            parts = line.split('|')
            if len(parts) != 10:
                raise ValueError(f'{code}:{physical}: expected 10 fields, got {len(parts)}')
            ordinal, raw_name, raw_class, raw_absent, *triples = parts
            ordinal = int(ordinal)
            key = f'{gid}:{ordinal}'
            if key in seen:
                raise ValueError('Duplicate roster ordinal; never merge learners by name')
            seen.add(key)
            sheet_row = None if code in unprinted else ordinal
            name = None if '?' in raw_name or raw_name in NULLS else raw_name
            reading = raw_name.replace('?', '').strip() if name is None else None
            src = {'filename': page['filename'], 'sheetRow': sheet_row,
                   'occupiedRowOnPhoto': physical, 'proposedRosterOrdinal': ordinal,
                   'associationApproved': False}
            related = [by_code[old]['filename'] for old, new in repeats.items() if new == code]
            learner = {'sourceKey': key, 'existingLearnerId': None, 'fullName': name,
                       'proposedNameReading': reading, 'sex': page['sex'],
                       'conventionalPlacement': placement(raw_class), 'arabicPlacement': None,
                       'daysAbsent': number(raw_absent),
                       'absenceCellState': NULLS.get(raw_absent, 'recorded'),
                       'subjects': {}, 'source': src, 'relatedRepeatViews': related,
                       'reviewFlags': ['HUMAN_APPROVAL_REQUIRED', 'EXISTING_ID_UNMAPPED']}
            if code in unprinted or not page['exact_name']:
                learner['reviewFlags'].append('CONTINUATION_ASSOCIATION_UNCONFIRMED')
            if related:
                learner['reviewFlags'].append('REPEAT_VERSION_RECONCILIATION_REQUIRED')
                issue(page, sheet_row, name or reading, 'source_versions', 'REPEAT_VERSION',
                      'More complete view used as DRAFT only; compare same row against earlier view. '
                      'No assertion of version precedence or permission to overwrite.', '|'.join(related))
            if name is None:
                issue(page, sheet_row, reading, 'fullName', 'UNREADABLE_NAME',
                      'Uncertain handwritten name; no approved full name supplied.', reading)
                learner['reviewFlags'].append('UNREADABLE_NAME')
            if raw_class in NULLS:
                issue(page, sheet_row, name or reading, 'class', 'MISSING_PLACEMENT',
                      'Class cell missing/unreadable; do not fill from November or neighbouring rows.')
                learner['reviewFlags'].append('MISSING_PLACEMENT')
            if raw_absent == '?':
                issue(page, sheet_row, name or reading, 'daysAbsent', 'UNREADABLE',
                      'Term absence total unreadable, not blank or zero.')
            row = {'halqah': gid, 'exact_halqah': group['exactSheetNames'][0],
                   'sex': page['sex'], 'session': cfg['session'], 'term': cfg['term'],
                   'source_filename': page['filename'], 'sheet_row': sheet_row,
                   'occupied_row_on_photo': physical, 'proposed_roster_ordinal': ordinal,
                   'name': name, 'proposed_name_reading': reading, 'raw_class': raw_class,
                   'class': learner['conventionalPlacement']['className'],
                   'arm': learner['conventionalPlacement']['arm'], 'days_absent': learner['daysAbsent']}
            for (subject, display, scope), triple in zip(SUBJECTS, triples, strict=True):
                tokens = triple.split()
                if len(tokens) != 3:
                    raise ValueError(f'{code}:{physical}:{subject}: expected three cells')
                scores = {c: number(t) for c, t in zip(COMPONENTS, tokens, strict=True)}
                states = {c: ('cropped' if t == '?' and subject in cfg.get('croppedSubjects', {}).get(code, [])
                              else NULLS.get(t, 'recorded')) for c, t in zip(COMPONENTS, tokens, strict=True)}
                learner['subjects'][subject] = {'name': display, 'scores': scores, 'cellStates': states}
                score_records.append({'studentSourceKey': key, 'subjectKey': subject,
                                      'existingSubjectId': None, 'programmeScope': scope,
                                      'existingClassId': None, 'scores': scores,
                                      'session': cfg['session'], 'term': cfg['term'], 'source': src})
                for component, value in scores.items():
                    row[f'{subject}_{component}'] = value
                    if states[component] in ('unreadable', 'cropped'):
                        reason = states[component].upper()
                        issue(page, sheet_row, name or reading, f'{subject}.{component}', reason,
                              'Cell not confidently readable.' if reason == 'UNREADABLE' else
                              'Cell outside complete photo frame. Null is NOT a confirmed blank.')
                        learner['reviewFlags'].append(f'{reason}:{subject}.{component}')
                    maximum = 60 if component == 'exam' else 20
                    if value is not None and (value < 0 or value > maximum):
                        issue(page, sheet_row, name or reading, f'{subject}.{component}', 'OUT_OF_RANGE',
                              f'Written {value}; maximum {maximum}. Kept unchanged.', str(value))
                        learner['reviewFlags'].append(f'OUT_OF_RANGE:{subject}.{component}')
            group['learners'].append(learner)
            flat.append(row)
            absence.append({'studentSourceKey': key, 'session': cfg['session'], 'term': cfg['term'],
                            'daysAbsent': learner['daysAbsent'], 'source': src})

    counts = {g: len(v['learners']) for g, v in groups.items()}
    if counts != cfg['expectedCounts']:
        raise ValueError(f'Count reconciliation mismatch: {counts}')
    for gid, group in groups.items():
        ordinals = sorted(l['source']['proposedRosterOrdinal'] for l in group['learners'])
        if ordinals != list(range(1, len(ordinals) + 1)):
            raise ValueError(f'Non-contiguous proposed roster ordinals: {gid}')
    inventory = []
    hashes = {}
    archive_hash = None
    if archive:
        archive_hash = hashlib.sha256(archive.read_bytes()).hexdigest()
        with zipfile.ZipFile(archive) as z:
            images = [p for p in z.namelist() if p.lower().endswith(('.jpg', '.jpeg', '.png'))]
            if sorted(Path(p).name for p in images) != sorted(p['filename'] for p in pages):
                raise ValueError('Archive images and inventory differ; no image may be omitted')
            for filename in images:
                hashes[Path(filename).name] = hashlib.sha256(z.read(filename)).hexdigest()
    for p in pages:
        reference = p['code'].startswith('r')
        repeated = p['code'] in repeats
        inventory.append({**p, 'sheet_type': p.get('sheet_type') or ('earlier-reference' if reference else 'exam-broadsheet'),
                          'handling': 'reference-only' if reference else
                          ('repeat-view-not-another-roster' if repeated else 'draft-transcribed'),
                          'repeat_of': by_code[repeats[p['code']]]['filename'] if repeated else None,
                          'sha256': hashes.get(p['filename']),
                          'rotation_clockwise_degrees': int(p['rotation_clockwise_degrees'])})
    for group in groups.values():
        if not group['teachers']:
            issue(next(p for p in pages if p['group'] == group['sourceGroupKey']), '*', None,
                  'teachers', 'MISSING_TEACHER', 'December teacher field blank. November reference '
                  'is not authorization to assign or create staff.')
        issue(next(p for p in pages if p['group'] == group['sourceGroupKey']), '*', None,
              'existing_ids,replacement', 'APPROVAL_REQUIRED',
              'No private school export/saved IDs or dependency list supplied. All identity matches '
              'and affected current roster members remain unknown. No name-only matching.')
    totals = {'inventoryPhotos': len(pages), 'examPhotos': sum(not p['code'].startswith('r') for p in pages),
              'referencePhotos': sum(p['code'].startswith('r') for p in pages),
              'repeatViewsExcludedFromSecondRoster': len(repeats), 'proposedHalqahSexGroups': len(groups),
              'draftLearners': len(flat), 'nullableScoreRecords': len(score_records),
              'scoreCells': len(score_records) * 3,
              'numericScoreCells': sum(v is not None for r in score_records for v in r['scores'].values()),
              'nullScoreCells': sum(v is None for r in score_records for v in r['scores'].values()),
              'unreadableScoreCells': sum(s == 'unreadable' for g in groups.values() for l in g['learners']
                                          for sub in l['subjects'].values() for s in sub['cellStates'].values()),
              'croppedScoreCells': sum(s == 'cropped' for g in groups.values() for l in g['learners']
                                      for sub in l['subjects'].values() for s in sub['cellStates'].values()),
              'outOfRangeCells': sum(r['code'] == 'OUT_OF_RANGE' for r in review),
              'openReviewRows': len(review), 'perHalqah': counts}
    payload = {'format': 'ndh-photo-review-transfer-v1', 'schoolName': cfg['schoolName'],
               'existingSchoolId': None, 'session': cfg['session'], 'term': cfg['term'],
               'validation': {'status': 'blocked-pending-human-review-and-private-id-mapping',
                              'importReady': False, 'approved': False, 'savedToSchool': False},
               'sourceArchive': {'name': cfg.get('archiveFileName'), 'sha256': archive_hash},
               'summary': totals, 'halaqat': list(groups.values()), 'scoreRecords': score_records,
               'absenceTotals': absence, 'reviewFlags': review,
               'excludedRepeatViews': [p for p in inventory if p['repeat_of']],
               'policy': {'replaceCoveredCurrentRostersOnly': True, 'matchByNameAutomatically': False,
                          'deleteSchoolWideLearners': False, 'preserveHistoricalResultsAndFinance': True,
                          'createArabicFusul': False, 'resetStaffCredentials': False,
                          'dailyAttendanceGenerated': False, 'nativeBackupCompatible': False}}
    fields = list(flat[0]) if flat else []
    result = {'inventory.csv': csv_text(inventory, list(inventory[0])),
              'learners.csv': csv_text(flat, fields),
              'needs_review.csv': csv_text(review, list(review[0])),
              'schoolos_import.json': json.dumps(payload, ensure_ascii=False, indent=2) + '\n',
              'reconciliation.json': json.dumps(totals, indent=2) + '\n'}
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--archive', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    files = compile_package(args.source, args.archive)
    if args.source.resolve() == args.output.resolve():
        parser.error('Keep source and output directories separate.')
    args.output.mkdir(parents=True, exist_ok=True)
    for name, content in files.items():
        target = args.output / name
        if args.check:
            if not target.exists() or target.read_text() != content:
                raise SystemExit(f'Generated output differs: {name}')
        else:
            target.write_text(content, encoding='utf-8')
    print('Review files checked.' if args.check else 'Draft review files generated. Live writes: NONE.')


if __name__ == '__main__':
    main()
