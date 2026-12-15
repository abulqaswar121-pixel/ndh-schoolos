# Qaloon intake validation

Base: `1bd976bbcc8d78dc946a66a2af6fa1daf9ec4a2f` · branch `arena/21208b3f-ndh-schoolos`.

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | PASS |
| `npm test` | **172 tests passed / 31 files** |
| `npm run build` | PASS |
| Focused ESLint on the new test | PASS |
| Node syntax check of compiler | PASS |
| `node scripts/compile-qaloon-broadsheet.mjs --check` | PASS: 24 learners, 144 nullable score records, 223 nulls, zero out-of-range source marks |
| Earlier Warsh compiler `--check` | PASS; prior intake and its two unresolved English CA1 discrepancies unchanged |

## Source fidelity

- Every one of the **432** source mark positions is compared against its exact learner row and fixed subject/CA1/CA2/Exam column; all original names, fractions, supplied class labels and 24 zero absence summaries are retained.
- **209 numeric marks** satisfy /20, /20 and /60. **223 explicit null cells** remain null: 216 conventional-subject cells, Abdulkarim Muktar's Qur'an CA1, and six Arabiyyah cells across Abdullahi Sani Abdulqadir and Abubakar Nasir Abubakar.
- Adjacent-row checks verify Muhammad Nasir Abubakar's Arabiyyah 18/18/52 is not shifted into either neighbouring missing row.
- Class counts are JSS 3: 2; JSS 2: 2; JSS 1: 4; Basic 5: 13; Basic 4: 1; Basic 4D: 2. No D/G arms are inferred for unarmed labels.
- Exactly 24 fresh Qaloon IDs and 144 unique score IDs are present. Scores route to the same learner's Halqah or Conventional class/programme, with the supplied session and term.
- Existing native conversion refuses missing actual class/subject mappings. Test-only mock bindings verify nulls become absent numeric keys, not zero, while the original transfer JSON retains literal nulls and wholly unrecorded subjects remain empty native dictionaries.
- Replacement metadata targets only Qaloon, prohibits old-name matching and preserves other Halaqat. No production replacement routine or seed was invoked.

## Import and environment boundaries

This is a private structured transfer/replacement intake, **not a completed live school import or a full backup**. It has no source range issues, but actual saved school/class/staff/subject identities and dependency review remain unresolved, so `importReady` remains false. No unknown identity, date, phone/PIN, parent record, blood group, daily attendance date, present count, complete total, grade or position was fabricated. Old roster removal must be executed only through a reviewed authorised workflow that handles historical/financial references without affecting other Halaqat or Conventional classmates.

Only a new compiler, private data/docs and regression tests are added. UI, authentication, server permissions, application runtime dependencies/locks, production seeds and earlier broadsheets are unchanged. The compiler uses local files and the existing range-check helper; it has no network or live write path. Dependencies were installed locally without modifying manifests/locks. Existing build/Workbox and test-harness warnings remain non-blocking; no unrelated audit upgrades or warning suppression were applied. No new browser/device test was needed or claimed for this data-only addition.

Ready for **Halqah 4 — Al-Imam Al-Bazzi** immediately. Repository PR integration, as requested by the user's standing instruction, does not itself change the live school workspace.
