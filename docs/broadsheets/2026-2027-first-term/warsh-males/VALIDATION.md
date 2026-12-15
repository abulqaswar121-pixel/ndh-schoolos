# Warsh intake and portal-tab validation

Base: `ee7673b6377f427deea9b200a0e10431e3891c39`. Branch: `arena/41aac825-ndh-schoolos`.

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | PASS |
| `npm test` | **166 tests passed / 30 files** |
| `npm run build` | PASS |
| Focused ESLint on new/shared UI/typed intake/tests | PASS |
| Semantic ESLint on six minimally edited legacy modules, existing formatting rule disabled | 0 errors; 3 existing hook-dependency warnings |
| Node syntax checks for compiler and browser script | PASS |
| `node scripts/compile-warsh-broadsheet.mjs --check` | PASS: faithful 19-row extraction, 114 nullable score records, 2 nulls and 2 blocking range issues |
| Browser check of six actual portal modules at 390/768/1280 pixels | **18 combinations PASS** |
| `git diff --check` | PASS |

## Source-data validation is not import approval

The compiler and tests passing mean the supplied extraction was preserved, not that all its marks satisfy the grading scale. The two supplied **English CA1 = 25** cells exceed the stated /20 maximum and remain explicitly blocked for correction. They were not silently clamped, rescaled, discarded or accepted as valid. All 342 score positions are checked against their exact learner row and source column, including fractional marks and Khalid Bashir's two explicit nulls. All 19 supplied zero absence summaries are retained without inventing daily attendance dates or present counts.

The numeric-score adapter recomputes range issues, refuses this blocked intake even if a metadata flag is changed, requires explicit saved class/subject mappings, checks placement/programme/session relations, and only then omits null keys for the existing native numeric ScoreRecord type. Test-only corrected fixtures do not modify the source/JSON or claim the actual corrections are known.

The package specifies replacement of only the existing reviewed Warsh roster, not a broad main-programme wipe or merge by old names. No existing school IDs, staff identity/phone/PIN, real admission number, parent contact, medical data or admission date was guessed. Conventional-subject transfer IDs are explicitly unmapped, and their marks are routed through academic classes to retain subject-teacher restrictions. Actual application of the replacement remains blocked pending source corrections, real-ID resolution and reviewed dependency handling.

## Browser evidence

`docs/ui/portal-tabs-browser-qa.json` retains measured widths, scroll distances, tap heights, keyboard navigation and page scroll positions. Tests use the actual modules under the existing isolated recording SPA, with fictional local fixtures and outbound origins blocked, not production authentication.

All six lists have computed no-wrap horizontal scrolling, containment and non-shrinking ≥44-pixel tab buttons. Synthetic touch gestures move overflowing menus; horizontal wheel input at their far edge does not move the document. Keyboard End focuses the last tab. Document width remains within the tested viewport in every case, and no JavaScript page errors occurred. The Academics scope selector/action buttons needed small responsive bounds/wrapping fixes discovered during this check; no global overflow clipping or print/report renderer changes were made. Login tabs retain their previous opt-out layout.

The older recording SPA initially could not load newer server-function imports. Its recording-only aliases now fail closed for scanning/branding functions as well. This changes no production auth/server module and grants no production access. Chromium needed its bundled minimal-Linux libraries extracted into ignored `.cache` for this environment. Browser tooling was installed transiently without changing manifests or locks.

## Remaining boundaries

No live school roster, account, PIN, financial record, attendance register or scores were written, uploaded or restored. No physical-phone claim or native-install test is made. This is a private review payload outside public assets and production seeds. The build retains existing non-blocking bundler/Workbox warnings; the three legacy hook warnings and existing test-harness document-nesting warnings were not suppressed through unrelated changes. Dependency audit notices were not addressed with unrelated upgrades.

The user has authorised creating and merging a PR after completed work; repository integration does not itself import this private payload into a live workspace. Ready to accept **Halqah 3** immediately while the two Warsh source corrections remain pending.
