# Changelog

## Unreleased

## 1.0.0 (2026-12-18)
- First release. Weekly schedule removed from CI, 60-second demo recording added, README status set to released (session 3.10). REQ-167 stays NOT VERIFIED (DEV-039).

### Build history
- Scaffold: Vite, TypeScript and Preact project, continuous integration, documentation files, source inventory (session 3.1).
- Specification adopted as `docs/spec.md`, with `scripts/trace.ts` in continuous integration and a pending list until release (session 3.2).
- Scorer 1.0.1 (1.0.0 before the C8 change) with lexicon 1.0.0 at first build: 24 signals, 45 rule rows, caps C1 to C8, three fixes per scorecard. Maths core: answer parser, tolerance, units, rounding, estimation range, seeded sprint generation, no-eval formula evaluator. Content schemas, lint and 14 original sample items. Calibration suite with 30 golden transcripts and a baseline file (session 3.3).
- Cap C8 reads the last non-percentage figure of the concluding segment (DEV-014). Hold-out result reported as seen (session 3.3 retry).
- Lexicon 1.1.0, scorer 1.0.2: the `structure` signal also reads an equation named with a verb, "multiply a by b" or "divide a by b" (DEV-015). Hold-out result reported as seen (session 3.3 independent review).
- Property tests await every fast-check assertion, so a failing property fails its test. Property M2 stops just short of the tolerance edge, so floating-point rounding no longer gives a false failure (DEV-016).
- Sprint plan: diagnostic form, skill estimates and map, spaced drills and queue; export, import and delete-all of the stored state on `#/settings` (session 3.6).
- British spelling is checked against the en-GB dictionary, offline, in place of the list of American spellings (DEV-046, session 3.8b).
- Review 3.9 findings fixed: cap C5 after a time cut, the data window across events, vague requests that name something, storage that fills up, the praise scan over JSX and single-quoted text, and INS-4 on given data items (session 3.9b, DEV-047 to DEV-051).
- Interface styled to the design and the assumption mark shown (session 3.9f, DEV-055 to DEV-058). Light and dark by system setting, no motion except the clock digits (REQ-199). The scorecard marks the matched words in the transcript and shows rule texts and notes. Rule texts BLD-1 and CHK-2 corrected.
- Scorer 1.0.3: a filler at the start of a sentence no longer joins the figures either side of it, and a comma after a number no longer hides a spoken sum (session 3.9j, DEV-066). The sprint's answer field keeps focus when a diagnostic part starts (DEV-067).
- README rewritten to the build standard: claim, demo placeholder, install, usage, three verify commands that continuous integration runs, the eight limits, the dictation mock statement, the hold-out result with its "seen" status, and the REQ-167 NOT VERIFIED wording (GATE 3.8-C). `tests/readme.test.ts` checks each part (REQ-205). Spec evidence section gains N9. The pending list is empty (session 3.9i, F-11).
