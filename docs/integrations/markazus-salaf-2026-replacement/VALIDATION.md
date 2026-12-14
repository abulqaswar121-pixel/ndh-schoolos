# Replacement handoff validation

Base: `9bd7597522e70040b59885e10f85773e6c27c9bf`. Active branch: `arena/f247f8b0-ndh-schoolos`.

## Results

| Check | Result |
| --- | --- |
| TypeScript (`npx tsc --noEmit`) | PASS |
| Full test suite (`npm test`) | **152 tests passed / 28 files** |
| Production build (`npm run build`) | PASS |
| Focused ESLint on changed/new TypeScript | PASS |
| Deterministic replacement compiler `--check` | PASS: 4 Halaqat, 86 fresh learners, 258 ScoreRecords, 62 blanks omitted |
| Whitespace (`git diff --check`) | PASS |
| Offline output accepted by existing `parseAndValidateBackupJson` | PASS in fixture and CLI tests |

## What is verified

- The four full male Riwayah titles and 15/25/22/24 learner counts match the supplied replacement request.
- Every one of 774 supplied score positions stays with the source learner row/column. Blank keys are absent; true zeroes, fractional marks, row-label suffixes and duplicated-name identities are retained.
- Generated fresh `Student` records do not inherit an old learner's ID, parent phone, contact, admission date or medical data. Unknown blood group is empty, not an invented O+.
- The scoped preparation removes old target learner records rather than merging by name or keeping withdrawn/reserved copies. An untargeted fixture learner with the SAME name as a fresh learner remains a distinct record.
- Old removed-learner academic references are pruned. Unrelated female learners/classes, Arabic classes/settings, staff/payroll and other learners are not wholesale overwritten.
- Existing class IDs and exact Conventional class names resolve correctly; the Hisham teacher resolves uniquely to an existing active Class Teacher/Mu’allim. No account/role/phone/PIN is created.
- Wrong school identities, missing/duplicate mappings, dependency-bearing cleanup classes, financial dependencies, published/locked First Term results, missing/ambiguous teacher records, invalid marks/relations and unclean remaining catalogue names reject preparation.
- Preparation is pure and idempotent with the reviewed existing-ID map (after removing already-completed empty-class cleanup from a repeat map). It does not mutate its input export.
- The CLI verifies standard backup-envelope checksums, dry-runs without a write, requires explicit confirmation for a NEW output file, refuses overwriting, and produces a raw snapshot accepted by the existing restore parser. Tests use only private temporary fixture files in ignored `.cache` directories and remove them afterwards.
- Existing teacher access functions now honour legacy `formTeacherId` OR `teacherIds`. The editor synchronizes/clears the primary alias when changing selection. Checkbox selection and the new ✕ badge removal controls are tested, along with the actual ClassesModule edit/save integration. Existing result locks, approval, subject-only roles and server assignment protections continue passing the full suite.

## Boundaries

No live school workspace, cloud database, account, login, PIN, payment, production seed or deployment was accessed or changed. No original paper sheets were provided; this validates the supplied extraction, not unseen handwriting. No physical-device or real-browser test is claimed in this handoff; UI tests render actual components in Testing Library.

Female titles/rosters were not provided and are not invented. The scoped JSON is not falsely presented as a complete backup: the operator must supply a private export and reviewed class map to produce an importable full snapshot. Referenced Nursery entries, unresolved female titles and financial dependencies require an explicit administrator decision before the preparation tool emits a clean replacement snapshot.

The successful build retains existing non-blocking bundler/Workbox warnings. npm installation used `--no-package-lock --ignore-scripts --legacy-peer-deps` without changing package manifests/locks; dependency audit notices were not fixed through unrelated upgrades. Existing test-harness document-nesting warnings are not hidden.

The full-code download contains the complete requested model/module plus supporting selector, access/helper/placement files, replacement tool/types, tests, private JSON/source/mapping guide and a patch against the base. There is no production page/layout redesign or generic seed mutation.
