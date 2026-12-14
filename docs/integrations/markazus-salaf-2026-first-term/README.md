# Markazus-Salaf: multiple teachers + First Term roster package

## Scope and missing input

The request names **six male Halaqat**, but provides **four** rosters:

| Supplied Halqah | Learners |
| --- | ---: |
| Halqah Al-Imam Qunbul An Ibn Kathir | 24 |
| Halqah Al-Imam As-Susi An Abi Amr | 22 |
| Halqah Al-Imam Hisham An Ibn Amir | 25 |
| Halqah Al-Imam Al-Bazzi An Ibn Kathir | 15 |
| **Total actually supplied** | **86** |

The two other Halaqat have **not** been invented. Supply their names and same-row marks to complete six. Nothing in this package deletes, deactivates or replaces older learners. No live roster, account, phone credential, PIN or score has been changed.

## Task 1 — complete code files

The repository changes and download bundle contain full files at their original paths:

- `src/types/school.ts` — backwards-compatible `ClassGroup` interface.
- `src/services/classTeacherAssignments.ts` — the single shared assignment rule and legacy normalizer.
- `src/components/schoolos/modules/ClassTeacherSelector.tsx` — controlled, keyboard-accessible multi-checkbox staff selector.
- `src/components/schoolos/modules/ClassesModule.tsx` — multiple selection, save, all-teacher display/search/CSV/print, accessible edit/delete names.
- `src/services/accessControl.ts` — class/halqah reads, attendance writes and score-write decisions now recognize every class-assigned teacher.
- `src/services/learnerPlacements.ts` — any assigned Halqah Class Teacher/Mu’allim can perform the existing permitted Conventional/Arabic placements.
- `src/components/schoolos/scanner/LearnerDetailsCollection.tsx` — collection-sheet group filter uses the same rule.
- `src/services/offlineSchoolStore.ts` — changed class-side assignments invalidate old offline scope, as staff-side assignments already did.

### Exact persisted interface

```ts
export interface ClassGroup {
  id: string;
  name: string;
  arabicName?: string | undefined;
  programmeId: ProgrammeId;
  levelOrder: number;
  nextGroupId?: string | null | undefined;
  /** Optional only for legacy persisted snapshots. New/edited groups save string[]. */
  teacherIds?: string[] | undefined;
  /** Legacy primary contact; new editor mirrors teacherIds[0]. */
  formTeacherId?: string | undefined;
  room?: string | undefined;
}
```

`teacherIds` is optional **at the storage boundary** so old snapshots and existing TypeScript callers that only have `formTeacherId` still load without a breaking migration. `withClassTeachers` returns `T & { teacherIds: string[] }`, so all normalized/editor saves have a required array. Example:

```ts
const group = withClassTeachers(existingGroup, [firstStaffId, secondStaffId]);
// group.teacherIds: string[]; group.formTeacherId === firstStaffId
upsertClassGroup(group);
```

Rules are explicit:

1. If `teacherIds` exists, use its unique non-empty IDs, including an intentional empty `[]`.
2. Otherwise fall back to `[formTeacherId]`, if present.
3. Existing `staff.assignedClassIds` remains an independent valid assignment path.
4. Editor saves synchronize `formTeacherId` to the first selected ID, or `undefined` if none. A stale legacy ID never silently grants extra access once a new array exists.
5. To revoke access, remove both the class-side selection **and** any existing independent Staff assignment. Removing just one must not silently destroy the other supported assignment path.

The complete selector and portal filter functions are in the named full source files, not truncated snippets. There is no new package dependency or database migration: classes already persist in the workspace JSON snapshot. Existing older clients that only understand `formTeacherId` will still see the primary teacher, but cannot display all co-teachers; update clients together for full UI support.

### Roles, login and authority

- In **Staff**, provision each teacher's existing phone/PIN account and choose **Class Teacher** or **Mu’allim** for class-wide management. Then use **Classes → Edit → assigned-teacher checkboxes → Save**. The same person may be selected in multiple groups.
- The dropdown lists staff but disables new selection of inactive/non-teaching/subject-only accounts. It does not silently promote a Bursar, Parent or Subject Teacher to class-wide privileges. Existing unsupported selections may be unchecked. Subject Teachers retain their existing academic-class/subject restrictions and Staff assignments.
- Normal server-verified phone/PIN sign-in remains unchanged. If an account is already provisioned with the PIN specified in the request, it uses that normal sign-in; this feature does **not** set/reset it or embed a shared PIN in code. Verify/provision accounts through the existing administrator workflow. No live login was attempted.
- The server's existing `schoolPortal.functions.ts` calls the updated `getAuthorizedSnapshot` and `mergePortalChanges` against its authoritative saved snapshot. A client cannot add itself to `teacherIds`: non-admin class edits remain rejected.
- Scope includes assigned learners only, never payroll/fees. Published results still queue edits for approval; locked terms still reject edits. Learner placement remains feature-flagged and cannot move another Halqah's learner or the learner's Halqah itself. No permissions are granted merely by knowing a school link or using a PIN value.

## Task 2 — JSON data

`halqah-import.json` is the requested **plain JSON array** with exactly the row schema, not an envelope. Metadata is separately in `package-summary.json`. The TypeScript interface and subject IDs are in `src/types/halqahImport.ts`:

```ts
export interface HalqahImportRecord {
  halqahName: string;
  fullName: string;
  conventionalClass?: string;
  scores: {
    quran?: { ca1?: number; ca2?: number; exam?: number };
    arabiyyah?: { ca1?: number; ca2?: number; exam?: number };
    tahdhib?: { ca1?: number; ca2?: number; exam?: number };
  };
}
```

- Session **2026/2027**, **First Term**. Quran → `sub-mks-1`; Arabiyyah → `sub-mks-2`; Tahdhib → `sub-mks-3`.
- CA1 / CA2 / Exam maxima: **20 / 20 / 60**. Full total maximum is 100; no total field is added to the requested schema. Do not display an incomplete total as a completed result.
- Every record is generated from **one source row**, with fixed field positions. No sorting by score, column compaction, fuzzy joins or row shifts.
- A `-` becomes an **omitted score property**. An entirely blank subject is `{}`. Both are empty under the optional-property schema and never mean zero. Unknown conventional classes are omitted, not guessed. When integrating, omit means “no supplied mark”; do not clear an already saved mark without separate explicit review.
- Genuine zeroes (Umar/Usman Shaikhu's Arabiyyah CA1), decimals (including 16.5, 37.5, 28.5, 58.5) and spellings are retained.
- `Aliyu Shehu (1)` and `Aliyu Shehu (2)` remain distinct source labels, not inferred conventional classes. The two `Ahmad Shehu` records belong to different Halaqat/classes. Match each explicitly to an existing stable student/admission ID before writing; **never deduplicate by name or use row position as identity**.
- The wrapped final Usman Umar Arabiyyah exam mark is **25.5**, still on his row.
- This is a **review/import payload**, not a replacement school snapshot and not an automatic database importer. Keep all existing learners and financial/history data; append/update only explicitly matched approved records. Back up first, scope to the intended school/session/term, and review every unmatched/ambiguous identity.
- These are private learner names and marks supplied by the user. Files stay under `docs/integrations`, **not** public assets or a production import. Do not publish the download or expose it to unauthorised portal roles.

`roster-source.tsv` is a reviewable transcription of the supplied rows. To regenerate/check the exact JSON offline:

```sh
node scripts/compile-markaz-halqah-roster.mjs
node scripts/compile-markaz-halqah-roster.mjs --check
```

The compiler validates 24/22/25/15 rows, duplicates within each group/class, field counts, strict numeric input and score bounds. It never touches the network, school data or auth services. Tests also compare all nine mark cells of all 86 records to their exact source columns and check blank/zero/decimal/duplicate-name edge cases. This verifies the supplied extraction, not original paper sheets that were not attached.

## Integration and validation

Full-file replacements target this repository's current base `27200d5d31f94096a3da3f4d2b5d8b06396bb1de`. For a project with additional edits, review/apply the included patch instead of overwriting newer files. Keep the server/shared access-control change and browser changes together. Existing credentials and blank-school seed data are unchanged. No new database migration is required.

```sh
npx tsc --noEmit
npm test
npm run build
node scripts/compile-markaz-halqah-roster.mjs --check
```

See `VALIDATION.md` for results and boundaries. The bundle includes complete updated files, regression tests, source transcription, JSON, metadata and an integration patch. No PR, deployment or live data import was requested for this change.
