# Al-Imam Qaloon 'an Nafi' (Males)

**Teacher:** Abdullahi Muhammad Rabi'u
**Session:** 2026/2027 · **Term:** First Term
**Current roster:** 24 fresh learners, in the exact supplied order.

## Complete JSON

[`broadsheet.json`](broadsheet.json) follows the same structured intake format as Warsh:

- `roster`: 24 rows with exact name, Conventional class, days absent and all six subject triples.
- `students`: 24 fresh `Student`-shaped transfer records with distinct Qaloon IDs; no old-name matching or reserved/withdrawn roster copies.
- `scoreRecords`: **144 nullable score records**, six per learner, with CA1/CA2/Exam keys present even when all three are null.
- `attendanceSummaries`: 24 exact term-level **days absent = 0** summaries. No present-day count, percentage, dates or daily register is fabricated.
- `halqah`, `teacherName`, `subjects`, `conventionalClasses`, `grading`, `session`, `term`, `replacement`, `validation` and `counts`: reviewable transfer metadata.

### Marks and missing cells

| Item | Count |
| --- | ---: |
| Learners | 24 |
| Subjects per learner | 6 |
| Score records | 144 |
| Source mark positions | 432 |
| Supplied numeric marks | 209 |
| Explicit null mark cells | **223** |
| Out-of-range numeric marks | **0** |

All **216** English/Mathematics/Basic Science cells are unrecorded and remain `null`, not zero. The other seven missing cells are:

- **Abdulkarim Muktar:** Qur'an CA1 only; his CA2 **15.5** and Exam **37** remain on his row.
- **Abdullahi Sani Abdulqadir:** all three Arabiyyah marks.
- **Abubakar Nasir Abubakar:** all three Arabiyyah marks. Muhammad Nasir Abubakar, immediately above him, retains **18 / 18 / 52**; no row shift occurs.

All recorded marks fall within **CA1 20 / CA2 20 / Exam 60**. Fractional values and original spellings are preserved; no totals, grades, class positions or averages are inferred from incomplete records.

### Exact Conventional class labels

| Label supplied | Learners |
| --- | ---: |
| JSS 3 | 2 |
| JSS 2 | 2 |
| JSS 1 | 4 |
| Basic 5 | 13 |
| Basic 4 | 1 |
| Basic 4D | 2 |

**Basic 5** and **Basic 4** remain exactly as supplied. They are not changed to D/G arms based on other students or earlier Halaqat. Ambiguous mappings to an existing school's class catalogue must be resolved by the administrator, never guessed.

## Replacement and import boundary

The JSON explicitly specifies **`replace-only-this-halqah-roster`** for Qaloon, **no old-name matching**, and preservation of all other Halaqat. It contains only these 24 fresh learners. It is not a merge instruction or a broad `prog-main` wipe. The previous Warsh intake and its two unresolved English CA1 issues are unchanged and do not contaminate this batch.

No live school was accessed or modified. This private transfer package is **not a complete school backup or a completed live replacement**. Before an authorised restore/scoped write:

1. Retain a private full pre-change school export and explicitly resolve the existing **male Qaloon** class ID. Do not select a different group using a fuzzy name.
2. Resolve all supplied Conventional classes, the six saved subject IDs and the existing active **Abdullahi Muhammad Rabi'u** staff record. No account, phone/PIN or real staff UUID is invented from the teacher's name.
3. Replace only the old Qaloon roster with these fresh records. Review old learners' historical, financial, parent and combined-group dependencies before removal; do not orphan references, silently delete money records, inherit old parent credentials or bypass result locks/approvals.
4. Preserve other Halaqat, Conventional classmates and Arabic Fusul. Religious marks use `prog-main`/Qaloon; conventional marks use `prog-1793617344714` and each learner's supplied Conventional class, respecting existing subject-teacher programme boundaries.
5. Use the normal authorised administrator workflow and a reviewed full snapshot/scoped import. Do not restore these few arrays as the entire school database. The older four-Halqah replacement script is specific to that earlier batch and must not be used for Qaloon.

Generated student, admission, class and `transfer-subject-*` IDs are **transfer references**, not assertions about existing school identifiers or official admission numbers. The religious IDs `sub-mks-1/2/3` follow the previously supplied specification and still need verification against the real school. English/Maths/Science IDs require explicit binding. Unknown guardian/contact, blood-group and date fields stay empty.

`validation.status` is **`ready-for-id-mapping`**, with **no source range issues**, but `importReady` remains **false** because actual workspace bindings/dependency review have not been supplied. This is not a claim that missing marks have become available or that a live replacement has occurred.

### Native ScoreRecord compatibility

The review JSON retains literal nulls in `NullableBroadsheetScoreRecord`. The application still uses numeric `ScoreRecord.scores`. Existing `toValidatedBroadsheetScores(batch, bindings)` checks ranges/relations and requires real saved class/subject IDs before converting; it represents native blanks by **absent keys**, never zero. Entirely unrecorded subjects convert to empty dictionaries, not zero-valued triples, while the original review JSON retains nulls. The helper only converts scores; it does not write students, provision accounts or perform a live roster replacement.

## Reproduction and checks

Node 22.18+ supports the compiler's TypeScript helper import:

```sh
node scripts/compile-qaloon-broadsheet.mjs
node scripts/compile-qaloon-broadsheet.mjs --check
npx tsc --noEmit
npm test
npm run build
```

`source.tsv` keeps one supplied learner per row with fixed nine-column structure. Tests compare every one of the 432 mark positions, class labels, names and absence values; verify the missing-row edge cases, fractions, scope, fresh IDs and class counts; exercise guarded native conversion; and ensure Warsh remains unchanged. No UI, authentication, production seed or existing school record is changed by the compiler.

This is private learner assessment data: keep it outside public assets and production seed imports. Ready to receive **Halqah 4 — Al-Imam Al-Bazzi** immediately.
