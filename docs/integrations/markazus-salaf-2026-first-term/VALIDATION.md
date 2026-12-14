# Validation and handoff

Base: `27200d5d31f94096a3da3f4d2b5d8b06396bb1de`. Work remains on the active integration branch; no PR/merge, deployment or live import was performed for this request.

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | PASS |
| `npm test` | **143 tests passed across 27 files** |
| `npm run build` | PASS |
| ESLint on new files and formatted changed files | PASS |
| Semantic ESLint on minimally edited legacy `accessControl.ts` and `LearnerDetailsCollection.tsx` with pre-existing formatting rule disabled | PASS |
| `node scripts/compile-markaz-halqah-roster.mjs --check` | PASS: 86 records; 24/22/25/15 across the four supplied Halaqat |
| `git diff --check` | PASS |

## Regression coverage

- Legacy formTeacherId fallback; normalized arrays; duplicate ID removal; synchronized legacy primary; explicit empty arrays override stale legacy IDs.
- Both co-teachers receive only assigned Halqah learners, not another Halqah's learners or financial data.
- Existing staff-side assignments remain valid independently of class-side assignments.
- Class teachers also work for ordinary classes with Quran/placement disabled.
- Both co-teachers can mark attendance and pass score-write decisions. Published scores queue for approval and locked scores remain denied.
- Server merge accepts the second teacher's attendance, permitted scores and Conventional placement edits; hidden learners remain unchanged. Class self-assignment is rejected.
- Assignment removal revokes class-side access and invalidates a changed offline scope.
- Native checkbox selector supports multiple selection and clearing; inactive/non-teaching accounts are not newly selectable.
- Real `ClassesModule` component tests open the edit dialog, load a legacy selection, add a co-teacher, save both IDs and legacy primary, display/search the second teacher, and save an unassigned group.
- All 774 source mark positions (86 × 3 × 3) remain attached to the original learner row; **62 blank mark cells** are omitted, not zero-filled. Zeroes, decimals, duplicated-name labels and wrapped Usman Umar exam mark are explicitly tested.

## Environment and limits

Dependencies were installed locally without changing the package manifest or lockfile (`--no-package-lock --ignore-scripts --legacy-peer-deps`, after npm's ordinary resolver failed). npm reports 10 existing dependency advisories (8 moderate, 2 high); no unrelated upgrade/audit fix was applied. The successful production build retains non-blocking bundler/Workbox warnings. One full-suite run overlapped a build and hit an existing PGlite test's five-second timeout; rerunning the full suite without the competing build passed all 143 tests. No timeouts or application configuration were changed to hide this.

No physical-device/real-browser session, live phone/PIN sign-in, real credential reset, production school edit, deployment or database import was performed. UI validation uses the actual React components under Testing Library. Roster validation checks the extracted data supplied in the request, not original paper sheets. Two Halaqat were not supplied and remain explicitly missing.

The ZIP handoff includes full source files at original paths, all new tests, source/JSON/metadata and an integration patch. Treat the roster as private student assessment data. It is not included in the public asset folder or imported by the website build.
