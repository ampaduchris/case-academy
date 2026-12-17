# Deviations

Every departure from spec, numbered, with reason. Hand edits by the owner are logged here too.

| Id | Session | Spec | Departure | Reason |
| --- | --- | --- | --- | --- |
| DEV-001 | 3.1 | REQ-204 (draft) | CI matrix runs Node 22 and 24, not 20 and 22. | STANDARD.md says the two newest long-term releases; Node 20 is past end of life. Closed in session 3.2: REQ-204 adopted with Node 22 and 24. |
| DEV-002 | 3.2 | STANDARD.md R1 | The trace is `scripts/trace.ts`, run by Node, not `scripts/trace.py`. | The repository is TypeScript. Node 22 and 24 run the script directly, so the test job needs no Python. Spec section 2 names `trace.ts`. |
| DEV-003 | 3.2 | STANDARD.md R1 | Until release the trace fails only on an untested MUST that is not in `scripts/trace-pending.json`. | No feature code exists yet, so every MUST is untested. The list may only shrink: the trace fails when a pending id gains a test. The release check requires it empty (spec section 2). |
| DEV-004 | 3.3 | 8.4 Compute | The "two figures" Compute evidence clause ignores a turn that restates a figure or asks a clarifying question. | Tuning transcript T07: an Ask turn that repeated a figure from the interviewer counted as Compute evidence. |
| DEV-005 | 3.3 | 8.2 Ask topics | When two topic terms overlap in a sentence, the longest term wins. | Tuning transcript T19: "by when" matched both objective and time, so one phrase counted as two topics. |
| DEV-006 | 3.3 | 8.2 Presence | The filler list is "um, uh, er, erm, you know, basically, I mean". It does not include "like". | Tuning transcript T14: with "like" the filler rate was 8.22 per 100 words, in the 8.1 and above band; without it 6.85. Raising the threshold instead broke the 8.0 and 8.1 boundary test. |
| DEV-007 | 3.3 | Golden band T13 insight | Band correction. Old band [4, 5], new band [3, 4]. Score seen: 3 (rule INS-3). | No single so_what turn uses figures from two data items, which INS-4 requires. This is a band correction, not a better scorer. Recorded in `bandHistory` of `tests/golden/T13.json`. |
| DEV-008 | 3.3 | 8.7 golden files | Conversion from the frontloaded draft is mechanical: per-dimension `why` is a keyword split of the draft's single reasoning paragraph (whole paragraph where no split fits); `durS` is estimated as words divided by 2.5; `steps` are empty, so only spoken arithmetic is scored for errors; the draft's "Skipped" lists are reported, not gated; golden items use the scorer-item subset of the content schema. | The draft has no per-dimension reasons, timings or step lists. |
| DEV-009 | 3.3 | 8.4 scorecard | A rule entry may carry an optional `note` ("no evidence found"). | Lets the scorecard say why a dimension scored at the floor. |
| DEV-010 | 3.3 | 8.4 Conclude | A reason may follow "because" within the first sentence of the concluding segment. | Tuning transcript T03 needed it to reach CON-3. |
| DEV-011 | 3.3 | 8.2 `second_method_or_anchor` | The phrase "compared with" alone does not fire the signal. | Tuning transcript T19: Check is skipped there. |
| DEV-012 | 3.3 | 8.2 `clarifying_question` | A question that contains a data keyword is a data request, not a clarifying question. | Keeps the two signals apart. |
| DEV-013 | 3.3 | 8.4, 8.5 | A step-away's duration is taken from the next interviewer turn. Cap C3 requires a non-empty concluding segment. | The attempt format has no explicit step-away end time. |
| DEV-014 | 3.3 | 8.5 C8 | Cap C8 compares the last figure of the concluding segment that is not a percentage, not the last figure of any kind. | Hold-out cell H01: a closing "80%" was taken as the estimate and capped Compute and Conclude. Found after the first hold-out run, so the hold-out result is reported as seen (spec 8.7 rule 4). Tests: caps.test, two new cases. |
