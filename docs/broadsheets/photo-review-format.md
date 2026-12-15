# Private original-photo review packages

The repository is public. **Do not commit original school photographs, learner
names, scores, contact details, or a private school export.** Keep them in
`artifacts/private/` (ignored), and deliver a private review archive separately.
Do not remove personal data from existing published history by rewriting it.

`python scripts/compile-photo-review.py` is an **offline, review-only compiler**.
It has no school connection, authentication credentials, importer, storage shim,
or network requests. Its output is deliberately blocked for live import.

## Reproduce a private package

Requires Python 3.10+; standard library only. From the repository root:

```sh
python scripts/compile-photo-review.py \
  --source artifacts/private/review/source \
  --output artifacts/private/review/output \
  --archive artifacts/private/original-photos.zip
# Repeat with --check to verify deterministic output without rewriting files.
python -m unittest discover -s scripts/tests -v
```

Always inspect the original photographs before authoring source files. Reusing
an earlier AI transcription is not original-photo verification. Never infer
Halqah count from image count, and never group sexes together by Riwayah name.

### Source files

- `package.json`: school/session/term; ordered `canonicalPages`; `repeatViews`
  mapping earlier view code to its more complete **draft** view; proposed display
  names; expected per-group counts; `unprintedRowPages`; optional
  `croppedSubjects` keyed by page code. Codes beginning `r` are reference-only.
- `pages.tsv`: one row per original image, including references and repeat views.
  Columns: `code`, `filename`, `group`, `sex`, `exact_name`, `teachers` (pipe
  separated), `rows`, `page_notes`, `rotation_clockwise_degrees`; optional
  `sheet_type`. Headerless pages leave `exact_name` empty. Store the reading
  rotation explicitly; never crop the original or drop columns. Staff-form name
  readings are reference-only and must never be treated as saved staff IDs.
- `<canonical page code>.psv`: ten pipe-separated fields per occupied learner row:
  proposed roster ordinal, full name as read, conventional class label as read,
  term Days Absent, then **six triples in canonical subject order**: Qur'an,
  Arabiyyah, Tahdhib, English, Mathematics, Basic Science. Confirm each original
  sheet's headings *before* placing triples here. Physical column order is not
  assumed. Each triple has exactly CA1 CA2 Exam, separated by spaces.
- `_` = visibly blank, `-` = dash, `?` = unreadable; all compile to JSON `null`,
  with distinct `cellStates`. `?` in a configured cropped subject is `cropped`,
  not blank or unreadable handwriting. A question mark in a learner name
  produces `fullName: null` plus a tentative `proposedNameReading`. Zero stays 0;
  decimals are not rounded; out-of-range values are retained and flagged.
- `review.tsv`: columns `code`, `row`, `field`, `code_type`, `uncertainty`,
  `proposed_reading`. Include corrected/crossed-out rows, version differences,
  uncertain names, ditto expansions and proposed continuation associations.

Only explicitly numbered sheet rows are output as `sheetRow`. On cropped,
unnumbered continuations, that field stays null; `occupiedRowOnPhoto` and a
separately labelled `proposedRosterOrdinal` locate the row without pretending
its serial number is visible. Proposed continuation associations remain blocked.

### Outputs and safeguards

The compiler emits `inventory.csv`, `learners.csv`, `needs_review.csv`,
`schoolos_import.json`, and `reconciliation.json`. CSV also uses literal `null`,
not zero or an ambiguous empty numeric cell. Every learner has six subjects and
18 labelled score cells. Absence is a term summary, not daily attendance.

A repeat view is listed in inventory and attached to the same learner source,
not appended as another roster. More complete view selection is **provisional**:
all affected rows have version-review flags. No date or completeness heuristic
establishes authority to overwrite conflicting readings. A reviewer must check
both photographs and resolve conflicts before any live conversion.

Inventory/archive filename coverage, original-byte SHA-256 hashes, row
contiguity, duplicate ordinals, sex separation, class-label parsing, triple
lengths and expected counts are checked. These are structural checks, **not
proof of handwriting accuracy**. Provide `replacement_plan.md` and
`merge_notes.md` alongside generated files, describing this package's actual
unresolved issues, replacement boundaries and executed checks.

## Relationship to actual SchoolOS types

This is `ndh-photo-review-transfer-v1`, **not a native backup**. Do not paste it
into the backup-restore screen or run an older, differently scoped roster
replacement script on it. No existing school, learner, staff, subject, or class
IDs are invented: `existing*Id` fields remain null. `sourceKey` is a review-file
reference only, never a saved learner ID.

Native `ScoreRecord.scores` is numeric with missing keys for absent marks. This
review format retains explicit nulls and per-cell states. After human approval,
a school administrator must privately map saved learner/class/subject/staff IDs,
resolve continuation/identity/version issues and prepare a dependency-aware
replacement preview. Only then convert null marks to omitted native keys,
using the existing validation service rather than changing native score types.
Missing conventional placements must be resolved before conventional scores can
be saved. Do not attach conventional marks to a Halqah to bypass that requirement.

Native attendance entries describe individual dates. Never translate a term
absence total into invented dates or days present. This package retains
`absenceTotals` separately. Arabic/Fusul placement is deliberately untouched.

Existing class assignments already support `teacherIds` plus legacy
`formTeacherId`, and `isStaffAssignedToClass` is used by access control and
learner-placement checks. Teacher IDs still require authorized private mapping;
a name appearing in a staff reference does not authorize account creation or a
PIN reset. Existing tabs already opt into bounded `TabsList scrollable`.
No report layout, login flow, branding, or unrelated screen is changed here.

## Before a live replacement

1. Obtain an authorized, school-scoped export and a restorable backup privately.
2. Confirm school UUID, session, term, every group/sex and all source readings.
3. Review the exact affected current memberships and supported identity matches.
   Unmatched old members leave **only that current-session covered roster**;
   never delete school-wide students, history, finance, payments or family links.
4. Preserve uncovered groups and Arabic Fusul. Confirm class arms explicitly;
   do not turn an unarmed class or an unusual arm into a guessed catalogue entry.
5. Approve each teacher's existing staff-ID mapping; retain phone/PIN credentials.
6. Use existing school-scoped, server-authorized saving and revision checks.
   Stop on a stale export or permission/dependency conflict. Verify saved counts
   and access for every assigned teacher. No unreviewed destructive replacement.
