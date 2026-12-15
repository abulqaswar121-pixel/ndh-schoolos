# Al-Imam Warsh 'an Nafi' (Males)

**Teacher:** Nasir Salisu · **Session:** 2026/2027 · **Term:** First Term

This is the next single-Halqah intake, prepared independently of the previous four-Halqah package. It contains **19 fresh learners**, their supplied Conventional class (17 Basic 5D / 2 Basic 5G), **19 days-absent summaries**, and **114 six-subject score records**. All 342 source mark positions remain attached to their original learner row. No other Halqah data is replaced by this package.

## Blocking source discrepancies — confirmation needed

The stated scale is **CA1 20 + CA2 20 + Exam 60 = 100**. Two supplied English marks exceed CA1's maximum:

| Source row | Learner | Subject / component | Supplied | Maximum |
| --- | --- | --- | ---: | ---: |
| 1 | Mukhtar Ibrahim | English CA1 | **25** | **20** |
| 9 | Anas Ismail | English CA1 | **25** | **20** |

The JSON preserves **25** in both places and flags both in `validation.issues`. It does not clamp to 20, rescale, silently alter the maximum, convert to null, or guess a corrected value. **The entire intake remains `blocked-needs-correction`; do not restore/import it as validated marks.** Obtain the confirmed corrections from the source. This does not prevent receiving/processing Halqah 3 next.

Khalid Bashir's Qur'an CA1/CA2 are explicitly **`null`**, not 0. All supplied decimals (55.2, 14.6, 8.5, 16.5) remain unrounded. Tahdhib's low exam values are retained on the stated /60 scale; they are not assumed to use a different maximum. No completed totals, averages, grades or ranks are invented.

## Files and JSON structure

- `broadsheet.json`: the complete requested **clean JSON object**.
- `source.tsv`: one source learner per row, with fixed subject/CA1/CA2/Exam positions.
- `scripts/compile-warsh-broadsheet.mjs`: deterministic, local-only compiler.
- `src/types/halqahBroadsheet.ts`: typed transfer records.
- `src/services/halqahBroadsheetIntake.ts`: source range checks and guarded conversion to native numeric score records.
- UI snippet, implementation details and browser evidence: `docs/ui/portal-tabs-scroll.md`.

Main JSON fields:

| Field | Meaning |
| --- | --- |
| `halqah`, `teacherName`, `session`, `term` | Exact supplied identity and term |
| `roster` | All 19 learners in source order, with class, days absent and six subject triples |
| `students` | Fresh `Student`-shaped transfer records; unknown biodata/contact/date values are empty |
| `attendanceSummaries` | Supplied term-level absence counts; all 19 are genuinely supplied zeroes |
| `subjects`, `conventionalClasses` | Transfer catalogue/references requiring review against the actual saved workspace |
| `scoreRecords` | 114 faithful nullable score records, 6 per learner |
| `replacement` | Explicit **replace-only-this-halqah-roster**, no old-name matching, preserve all other Halaqat |
| `validation` | Two blocking marks, unresolved class/staff/subject bindings and truthful import readiness |

Generated learner/admission/class/transfer-subject IDs are **transfer references**, not statements about existing registered IDs. Official admission numbers, dates, parent contacts and blood groups were not supplied and are not guessed. `teacherName` does not create a staff identity, phone/PIN or assignment to an invented UUID.

The three religious subject IDs `sub-mks-1`, `sub-mks-2`, `sub-mks-3` come from the prior supplied specification and still need verification against the actual school. Actual English/Maths/Science IDs were not supplied; `transfer-subject-*` references deliberately make that missing mapping visible instead of pretending to know it.

### Programme/class routing

- Qur'an, Arabiyyah and Tahdhib records use **`prog-main`** and the Warsh Halqah transfer ID.
- English, Mathematics and Basic Science use **`prog-1793617344714`** and the learner's Basic 5D/5G transfer class ID. They remain grouped with that same learner in the Halqah `roster` view, but do not bypass existing subject-teacher academic-class restrictions by storing conventional marks in a Halqah.
- Arabic Fusul, other Halaqat, other Conventional classmates and their data are outside this replacement scope.

### Nulls and native ScoreRecord compatibility

The current application uses numeric `ScoreRecord.scores: Record<string, number>`. The faithful review transfer deliberately uses:

```ts
interface NullableBroadsheetScoreRecord extends Omit<ScoreRecord, "scores"> {
  scores: { ca1: number | null; ca2: number | null; exam: number | null };
}
```

Do not cast this blocked review JSON to a complete application backup. `toValidatedBroadsheetScores(batch, bindings)` recomputes range issues (it does not trust a changed `importReady` flag), refuses the two 25s, checks learner/class/programme/session relations, requires explicit real saved class/subject mappings, and only then represents native blanks by **omitted keys**, never zero. The original JSON always keeps its explicit nulls. This helper converts score records only; it is not a live writer, account provisioner or automatic roster replacement.

### Roster replacement boundary

Once the two marks are confirmed/corrected and mappings reviewed:

1. Retain a complete private pre-change school backup and use the normal authorised administrator workflow.
2. Explicitly resolve the existing **male Warsh** class ID, Basic 5D/5G classes, six real subject IDs and existing active Nasir Salisu staff record. Do not choose a group by a fuzzy name or grant access just because a public school link is known.
3. Replace **only that Halqah's previous learner roster** with these 19 fresh learners. Do not merge old names, reserve withdrawn copies, or reuse an obsolete learner's parent linkage. Preserve other Halaqat and Conventional classmates.
4. Review old learners' financial/history/parent/combined-group dependencies before destructive removal. Do not orphan records, silently delete money records, bypass published/locked results or wipe unrelated Arabic/Conventional data.
5. Use a reviewed complete snapshot/authorised scoped write, not a blind restore of these few arrays as the whole school database. The earlier four-Halqah replacement script is deliberately not reused: it validates that specific earlier package, not this blocked six-subject intake.

No live workspace/old roster has been changed by preparing or merging these repository files. This is an honest blocked review package pending two source corrections and real-ID resolution, not a claim that private school data has been imported.

### Attendance is a summary, not invented daily records

The source says **Days Absent: 0** for each learner. No dates, number of school-open days or present/late/excused breakdown were supplied. The package stores the exact zero summary; it does **not** fabricate daily `AttendanceEntry` rows, infer 100% attendance or replace a daily register with guessed dates.

## Regenerate and validate

Node 22.18+ supports the native TypeScript import used by the compiler:

```sh
node scripts/compile-warsh-broadsheet.mjs
node scripts/compile-warsh-broadsheet.mjs --check
npx tsc --noEmit
npm test
npm run build
```

The compiler succeeds when the extraction is represented faithfully, including explicitly flagged source errors; that does **not** imply import readiness. Keep this private learner assessment payload out of `public/` and production seeds. Halqah 3 can be supplied immediately while these two corrections remain pending.
