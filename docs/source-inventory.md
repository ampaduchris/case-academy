# Source inventory

Session 3.1. Read from three private single-file HTML apps, which are not in this repository and never will be (REQ-189). This file records what each app does and what v1.0 does with it. "Keep as idea" means the mechanism or shape carries over, rewritten from the specification. "Replace" means the item is not carried over; v1.0 writes original content (REQ-185). No source text, figure, name or code is reproduced here.

The three apps are called A, B and C. A is a timed practice app, B a short-horizon drill app and C the largest, with an embedded JSON data block. Sizes are as read: A about 590 lines, B about 420 lines, C about 6,900 lines.

## 1. Features

| Feature | In | What it does | v1.0 decision |
| --- | --- | --- | --- |
| Case list with one active case | A | Side list of 13 cases, one open at a time, saved attempts per case | Keep as idea (Practice mode, section 6) |
| Timed stepper | A, C | Six-step routine on a clock with a target time per case; next-step button | Keep as idea (Interviewer mode, section 7.1) |
| Clarifications on request | A, C | Questions a candidate may ask, answered only when asked | Keep as idea; matching rules rewritten (7.2) |
| Data on request | A, C | Figures given only when the candidate asks for them by topic | Keep as idea; add the no-computed-answers lint (REQ-177) |
| Hint button | A | One structure hint on demand | Keep as idea (7.2) |
| Scratch pad | A | Free text area kept with the attempt | Keep as idea |
| Extensions | A | Follow-up questions released one at a time | Keep as idea (scripted questions) |
| Pressure events | A, C | Three events in A (interviewer steps away, time cut, number challenged); six in C (adds interrupt, silence, own error) | Keep as idea; seeded schedule and recovery scoring rewritten (7.3) |
| Maths sprint | A, C | Ten items, 20 seconds each, method said aloud; C adds families, seeded generation, tolerance and spoken checks | Keep as idea (section 9); all item text replaced |
| Rubric scoring by hand | A | Five dimensions on a 1 to 4 scale, self-scored | Keep as idea only for the manual path |
| Rubric scoring by signals | C | Nine dimensions; code detects signals in the transcript, applies stage evidence, skipped-stage rules and caps | Keep as idea; rebuilt as the deterministic scorer (section 8) |
| Model review | A, B, C | Optional review by a model through the host app; JSON verdict with fixes | Replace: v1.0 uses the visitor's own key in the browser (section 12) |
| Skill estimates | B, C | Estimate per skill; update `0.5 * e + 0.5 * r` | Keep as idea (REQ-122) |
| Spaced drills | B, C | Miss returns in 8 minutes, near miss in 30, pass in 90, done after two passes | Keep as idea (REQ-125) |
| Drill queue | B | Due first, earliest first; unseen by weakest skill | Keep as idea (REQ-126) |
| Diagnostic form | B, C | Fixed starting form that sets the skill map | Keep as idea (REQ-120) |
| Skill map | B, C | Level from 0 to 5 per skill and the weakest named | Keep as idea (REQ-123) |
| Countdown to a target date | B, C | Days left and a daily plan | Keep as idea, user-set target date (REQ-128); no fixed date |
| Final check | B | One closing test with a pass bar | Replace: not in v1.0 scope |
| Interview card | B | One-page summary to read before the interview | Replace: not in v1.0 scope |
| Estimation with two depths | C | Equation and steps at a short and a long depth; reference value, tolerance, second-method check, most sensitive input | Keep as idea (REQ-173) |
| Chart reading | C | Eight chart families, drawn from a spec, with expected insights and a so-what | Keep as idea; charts redrawn from new data (6, REQ-171) |
| Brainstorm | C | Category-then-ideas exercise with an expert version | Keep as idea; optional field of a case (REQ-172) |
| Synthesis | C | Conclusion from given findings, answer first | Keep as idea (diagnostic part 5) |
| Spot the flaw | C | Eight worked solutions with one planted error | Keep as idea; out of v1.0 unless the spec adds it |
| Formula sheet and glossary | C | 23 formulas, 73 abbreviations | Keep as idea; glossary drives the style lint (REQ-187) |
| Audio episodes | C | Twelve spoken lessons using browser speech synthesis, with drill pauses and a transcript | Keep as idea; two original episodes (REQ-171) |
| Dictation | B, C | Browser speech recognition into the answer field | Keep as idea; typed fallback, tested against a mock (REQ-198) |
| Holdout and calibration sets | C | Eight unseen cases and three calibration transcripts for the scorer | Keep as idea; new synthetic transcripts (section 8.7) |
| Readiness targets | C | Eight rules over attempt history (skip rate, median time to structure, maths accuracy and speed) | Keep as idea (REQ-129 and section 15) |
| Sources and anchors | C | 57 anchored real-world figures with year, source, URL, access date and confidence | Keep as idea; every figure re-sourced (REQ-178) |
| Storage | A, B, C | Browser local storage per app; C adds a profile and attempts | Keep as idea; add JSON export and import (section 11) |
| Dark mode, reduced motion | A, C | Colour scheme and reduced-motion media queries | Keep as idea (REQ-196, REQ-199) |

## 2. Rubric

| Source | Dimensions | Scale | v1.0 decision |
| --- | --- | --- | --- |
| A | Clarify, Structure, Maths, Sense check, Synthesis | 1 to 4, descriptors per level | Replace |
| B | Twelve skills with a rule, steps, a spoken example and a trap each | Estimate 0 to 1, level 0 to 5 | Keep as idea; reduced to eight skills (REQ-121) |
| C | Ask, Build, Drive, Compute, Check, Insight, Create, Conclude, Presence | Scores per dimension with evidence, caps and skipped-stage rules | Keep as idea; v1.0 scores eight dimensions by the rubric in section 4 and publishes it on the rubric page |

Descriptors, caps and thresholds are rewritten in section 4 and 8 of the specification. None is copied.

## 3. Content list

| Content | Count in source | Used for | v1.0 decision |
| --- | --- | --- | --- |
| Cases | 13 in A, 12 in C | Practice and Interviewer mode | Replace. Original cases only, at least 8 (REQ-171). Families to cover: profitability, market entry, cost reduction, operations, product launch, investment, one unconventional |
| Estimations | 13 in C (7 in A) | Estimation practice | Replace. At least 8 original (REQ-171) |
| Chart sets | 8 in C | Chart reading | Replace. At least 6 over the families bar, line, scatter, bubble, distribution, clustered bar |
| Maths families | 34 in C, 40 fixed items | Sprint | Replace. At least 12 families over 6 groups (REQ-171); groups worth keeping: multiplication, percentages, growth, break-even, shares, conversions |
| Drills | tied to 12 skills in B, 40 family prompts and 20 drive items in C | Drill queue | Replace. At least 24, two per skill (REQ-171) |
| Lessons | 14 in C, 12 skill lessons in B | Learn pages | Replace; fold into drills and the rubric page |
| Audio episodes | 12 in C | Case radio | Replace. Two original episodes |
| Diagnostic forms | 2 in C | Starting skill map | Replace. One fixed form (REQ-120) |
| Interviewer personas | 5 in C, weights and voices | Styles | Replace. Invented characters with no real names; two styles (candidate-led, interviewer-led) per section 7.4 |
| Pressure scripts | 6 in C, 3 in A | Pressure events | Replace wording; keep the six event types |
| Anchors | 57 in C | Real-world figures | Replace. Each figure re-sourced and quoted from its source (REQ-178); none carried across unchecked |
| Source list | 10 in C, including books, a video and a guide | Provenance | Replace. v1.0 cites only primary data sources, no casebook, course or video (REQ-185) |
| Formula sheet | 23 | Reference | Replace wording; the formulas themselves are standard arithmetic |
| Glossary | 73 | Style lint | Replace; write a new list |
| Calibration and holdout transcripts | 3 and 8 | Scorer tests | Replace. Synthetic transcripts written for this repository (REQ-189) |
| Worked flaws | 8 | Spot the flaw | Replace if used |

## 4. Material that must not carry over

Real-world names of firms, interviewers, referrers and interview dates appear in the source apps' titles, lesson text and example transcripts. Personal interview history and dated plans appear in B. All of it is excluded. The banned-names list and the scrubber (REQ-186, REQ-189) enforce this on every pull request.

## 5. Notes for later sessions

- C is a single file with one 600 kilobyte JSON data block. v1.0 uses one JSON file per content item with a schema (REQ-170), so nothing is ported file to file.
- A and C call a host-provided model interface. v1.0 has no host. It uses the visitor's key, held in the browser only.
- C and B contain a spacing rule, a skill update rule and a queue order that match section 10 of the draft specification. The rules in the specification are the authority; the source is not consulted again.
- Source apps use remote web fonts. v1.0 loads nothing from another origin.
