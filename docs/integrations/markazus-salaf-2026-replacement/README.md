# Markazus-Salaf — fresh 2026/2027 roster replacement

## This supersedes the earlier “keep old learners” instruction

Use **`workspace-replacement.json` in this directory**, not the earlier `markazus-salaf-2026-first-term/halqah-import.json` merge-oriented handoff. The current request explicitly requires replacement: **no matching by old name, no reuse of old learner records, no reserved/withdrawn copies of obsolete learners in the target roster**.

The private package has one clean JSON object with:

- `halqahNames` and `halaqat`: the four exact, full male Riwayah titles below, as `ClassGroup` objects.
- `students`: **86 completely fresh `Student` records** with generated import IDs.
- `scores`: **258 `ScoreRecord` records** (three per learner), First Term **2026/2027**, attached to that learner's Halqah and row.
- `conventionalClasses`: only the supplied Conventional names/arms, mapped to `prog-1793617344714`.
- `subjects`: `sub-mks-1` Al-Qur'an; `sub-mks-2` Al-Arabiyyah; `sub-mks-3` At-Tahdhib, all in `prog-main`.
- `gradingComponents`: CA1 20, CA2 20, Exam 60. Maximum completed total 100; no invented total field.
- `teacherAssignments`: the supplied **Muhammad Anwar Umar → Hisham** requirement, resolved against the real existing staff record during preparation, never a fabricated staff ID/account.
- `sourceRows`, `counts`, missing-input notes and explicit replacement policy for review.

| Exact title | Fresh learners |
| --- | ---: |
| Halqah Al-Imam Al-Bazzi 'an Ibn Kathir (Males) | 15 |
| Halqah Al-Imam Hisham 'an Ibn 'Amir (Males) | 25 |
| Halqah Al-Imam As-Susi 'an Abi 'Amr (Males) | 22 |
| Halqah Al-Imam Qunbul 'an Ibn Kathir (Males) | 24 |
| **Total supplied** | **86** |

**Female Halqah names and learner lists were not supplied.** `femaleHalqahNames` is empty **because input is missing**, not a deletion instruction or a claim the school has no female Halaqat. Existing untargeted female records remain intact. Use `otherHalqahTitles` only with exact administrator-provided female titles to finish their catalogue names. No authentic-sounding titles are invented. `prog-arabic` and existing Arabic classes, learners and settings outside the four replaced male rosters remain intact; no Arabic placement is guessed for a fresh learner.

## Blank marks and fresh identities

Every source row is transcribed in `roster-source.tsv`. Each triple uses fixed CA1/CA2/Exam positions. A `-` is an **omitted mark key**, never 0. An entirely blank subject has `scores: {}`. All **62 blank mark cells**, supplied zeroes and decimals remain unchanged. Do not turn an incomplete record into an asserted completed total.

Names and row order are exactly the new request, including **Aminu (row 2)**, **Isma'il (row 13)** and **Aliyu Shehu (1)/(2)**. The two Ahmad Shehu records remain distinct by Halqah and fresh ID. Usman Umar's Arabiyyah exam remains **25.5**.

The learner IDs and `MKS-IMPORT/2026/...` admission IDs are **generated import identifiers**, not claims about previously registered identities or official admission numbers. All unknown guardian/contact, date, address, health and blood-group fields are empty. No default blood group, admission date, PIN or parent identity is invented. `Student.bloodGroup` now permits `""` to represent unknown. Review generated admission identifiers before restoration. No old parent credentials/phone linkage are copied onto the new children.

## Complete TypeScript and UI files

The handoff ZIP contains complete files (not snippets):

- `src/types/school.ts`: existing `ClassGroup.teacherIds?: string[]` plus `formTeacherId?: string`; adds an empty unknown blood-group value for honest fresh records.
- `src/services/classTeacherAssignments.ts`: **OR** semantics — a teacher ID in the legacy primary field **or** the array is recognised, as well as existing independent staff-side assignments. This intentionally supersedes the previous array-authoritative behaviour.
- `src/components/schoolos/modules/ClassesModule.tsx`: existing multi-checklist saves multiple teachers, supports assigning the same teacher in other groups, and mirrors the first selected ID to `formTeacherId`.
- `src/components/schoolos/modules/ClassTeacherSelector.tsx`: native accessible checkboxes **plus selected-teacher badges with explicit ✕ remove buttons**, including removable unavailable staff IDs.
- `src/services/accessControl.ts`, `learnerPlacements.ts` and `offlineSchoolStore.ts`: complete existing callers included for integration; their shared helper now supplies the requested OR check for reads, attendance, score writes and placements.
- `src/types/markazReplacement.ts`, `src/services/markazRosterReplacement.ts`: typed, validated, **offline-only** preparation of the scoped replacement.
- `scripts/compile-markaz-replacement.mjs`, `scripts/prepare-markaz-replacement.ts`: deterministic data packaging and explicit private-backup preparation.
- Tests cover all 774 supplied score positions, roster replacement, identity separation, private backup compatibility, teacher OR access, badge removal and safety checks.

### Exact ClassGroup interface

```ts
export interface ClassGroup {
  id: string;
  name: string;
  arabicName?: string | undefined;
  programmeId: ProgrammeId;
  levelOrder: number;
  nextGroupId?: string | null | undefined;
  teacherIds?: string[] | undefined;
  formTeacherId?: string | undefined;
  room?: string | undefined;
}
```

An old primary absent from `teacherIds` still grants the requested legacy OR access. The normal editor resolves both into a unique selected list; every change/save synchronizes `formTeacherId` to `teacherIds[0]`, or clears it when none remain. Independent `staff.assignedClassIds` is still a supported access path: to revoke a teacher completely, remove any corresponding Staff assignment too. Assignment never promotes a Bursar/Parent/Subject Teacher into class-wide rights. Use existing **Class Teacher / Mu’allim** accounts for this workflow; subject-only account restrictions remain unchanged.

## Importing into the actual workspace safely

**The package itself is not a complete SchoolOS backup.** Current school class IDs, school code, real staff IDs, female titles and financial dependencies were not supplied. Blindly restoring only three arrays would erase unrelated school settings/data, so no false full-school backup is generated from guesses.

Instead, the provided offline tool builds a **real importable raw `SchoolDatabaseSnapshot`** from a private export and your explicit class map. The existing Backup/Restore parser accepts that resulting file (verified by tests). There is no new auth bypass, production route, account write, database seed or automatic login-time migration.

1. As the school administrator, export and retain an untouched **complete private backup**. Keep it outside Git/public folders. No live export was accessed in this task.
2. Copy `class-map.template.json` to a private `.cache` file. Fill the exact exported `settings.name` and `settings.code`.
3. Map each incoming Halqah ID to the **existing `prog-main` class ID whose roster is obsolete**. This retains class identity, room, promotion links and existing class-side teachers, but **not old learners**. Use JSON `null` only when genuinely creating a new group. No fuzzy name matching selects a target.
4. Supply explicit `removeEmptyHalqahClassIds` for non-Halqah catalogue entries such as Nursery 1. The output Halqah list contains only full gender-labelled titles. **A class with learners or dependent academic/fee/exam records cannot be blindly deleted**: rehome/review those records first. Conventional Nursery classes outside `prog-main` are not removed.
5. If other existing Halqah titles are abbreviated, put their IDs and exact full `(Males)`/`(Females)` titles in `otherHalqahTitles`. The tool refuses to emit an unclean `prog-main` catalogue, rather than guessing female Riwayaat or deleting their learners.
6. Exactly one active Class Teacher/Mu’allim called **Muhammad Anwar Umar** must exist. The tool resolves that real ID, preserving existing co-teachers; missing/duplicate/wrong-role staff blocks output until reviewed. It never fabricates a staff member, phone or PIN.

From the project root, using Node **22.18+** (native TypeScript stripping):

```sh
# Validate the generated private package against the reviewed same-row source:
node scripts/compile-markaz-replacement.mjs --check

# Preview the deletion/insertion counts and resolved class IDs; writes NOTHING:
node scripts/prepare-markaz-replacement.ts \
  --backup .cache/private-school-export.json \
  --map .cache/reviewed-markaz-class-map.json

# Only after reviewing the report, explicitly create a NEW local snapshot file:
node scripts/prepare-markaz-replacement.ts \
  --backup .cache/private-school-export.json \
  --map .cache/reviewed-markaz-class-map.json \
  --output .cache/markaz-2026-reviewed-snapshot.json \
  --confirm-replacement
```

The tool verifies a standard exported envelope's checksum, requires exact school identity and all four mappings, rejects identifier collisions, checks score ranges/relations, and refuses to overwrite either the export or an existing output file. It reuses exact-name Conventional classes, creates missing supplied ones without inventing arms, sets the current session/term, and applies 20/20/60 to the target Halqah classes. Existing Arabic programme configuration is not overwritten.

### Destructive boundary — review this before confirmation

- Old `Student` records assigned to the four explicitly mapped Halaqat are **removed**, not renamed, merged, withdrawn or reserved. This also removes those old learners from their Conventional/Arabic placements. No old name is copied into a fresh learner record.
- Their old scores, attendance, affective records, Quran progress and pending score edits **across all sessions** are removed to avoid dangling learner references; the dry-run reports counts. This is a roster replacement, not an archival rollover. Keep the private pre-import export if historical recovery is required.
- Old learner membership is removed from combined teaching groups. Unrelated learners/groups, staff/payroll, female rosters, Arabic settings and audit/communication logs are not wholesale replaced. Existing audit/notice text is historical evidence, not a reserved roster entry.
- **Financial dependencies block preparation**: the tool will not silently delete payments or persisted invoices for removed learners. Resolve/archive those through a separate reviewed administrator workflow before retrying. First Term published/locked results also block the tool; review them through normal administrator controls first. No locks or credentials are bypassed.
- An unknown/unclean remaining group, unresolved teacher or referenced Nursery entry must be resolved explicitly; there is no broad delete-all-`prog-main` shortcut.

Finally, inspect the newly generated snapshot, verify the four roster counts **15/25/22/24**, compare each row against the request, and restore it through the existing authorised school administrator Backup/Restore workflow. Recheck the school identity displayed by that workflow. This script only prepares a local file; it does **not** sign in, upload, restore or alter a live workspace.

## Validation

See `VALIDATION.md`. No PR, deployment or live school data import is included in this request. Private learner names/marks stay under `docs/integrations`, never public assets or production seed imports. The full-file bundle targets base `9bd7597522e70040b59885e10f85773e6c27c9bf`; review the patch instead of overwriting other newer project edits.
