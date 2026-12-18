# case-academy specification

Version 1. Adopted on 17 Dec 2026 by session 3.2 (Opus 5.5) from a draft written on 15 Nov 2026 by Fable 5.2. Section 16.4 lists every change made on adoption.

Evidence behind this file: section 16 lists what was read, what was traced by hand and what was not checked. No code has been run against the rules of section 8. The scorer thresholds there are untested parameters until session 3.3.

## 1. Purpose

case-academy is a static web app for practising case interviews. It has three modes: Practice, Interviewer and Sprint plan. It scores each attempt against a public rubric with rules that a reader can inspect, and it can ask a language model for a second opinion on the visitor's own key.

This document is the sole authority for behaviour. Prompts, README text and tests never override it.

### 1.1 The claim, exactly

For every attempt, the app shows a score from 1 to 5 on each active rubric dimension, and for each score the ids of the rules that produced it and the words in the transcript that each rule matched. The same transcript always produces the same scores. No score depends on a network call.

### 1.2 What is not claimed

| Limit | Meaning |
| --- | --- |
| LIM-1 Rules read words, not meaning | The scorer matches phrases, counts and timings. A candidate who says the right thing in unusual words can be scored low. A candidate who says "my hypothesis is" before nonsense can be scored high. |
| LIM-2 Not a prediction | A score is a count of observable behaviours. It does not predict the outcome of a real interview. |
| LIM-3 Correctness of ideas | The scorer checks arithmetic that is spoken as an equation and figures that map to a verified step. It does not judge whether a structure is the right one for the case or whether an idea is good. |
| LIM-4 Non-obvious ideas | The Create descriptor at 5 asks for one non-obvious idea. The rules do not assess this element (section 8.4, Create). |
| LIM-5 Typed answers | Filler words and pace are measured only from dictated turns. A typed attempt is scored on Presence from turn length, check-ins and recoveries only, and the scorecard says so. |
| LIM-6 Dictation | Dictation uses the browser speech interface, which is absent in some browsers and in headless test browsers. It is tested against a mock. Transcription errors are the candidate's to correct before a turn is sent. |
| LIM-7 Model review | The optional model review is advice from a model. It never changes a rule score. Its quality is measured only by the eval of section 12.3, on one named model, on the date of the baseline. |
| LIM-8 Calibration size | The scorer is tuned on 20 transcripts and checked on 10 it was not tuned on. All 30 were written by a model. This is a small set with one family of author. |

The README repeats this table. The words "estimate from text rules" appear on every scorecard. The words "your level" and "you would pass" are never used.

## 2. Conventions

- MUST, MUST NOT, SHOULD and MAY have their usual specification meaning. Every MUST and MUST NOT has at least one test. A SHOULD without a test is allowed.
- Requirement ids are `REQ-###`. Ids are never reused or renumbered. A removed requirement keeps its row with the text "withdrawn" and the reason. Ids leave gaps for additions during review.
- Tests carry the tag `req: REQ-###` in the test title, in the form `it("[REQ-052] ...")`. One test may carry several tags.
- `scripts/trace.ts` reads every table row in this file that begins `| REQ-`, reads the tags from Vitest and Playwright test titles, prints the matrix, and exits 1 if any MUST or MUST NOT has no test.
- Until release, `scripts/trace-pending.json` lists the MUST and MUST NOT ids whose building session has not yet run. The trace exits 1 when a MUST has no test and is not pending, when a pending id has a test (remove it from the list), and when a pending id is not a MUST or MUST NOT of this file. The release check requires the list to be empty.
- A MUST whose proof is a job in continuous integration (Lighthouse, bundle size, mutation testing) is traced by the Vitest test that reads that job's configuration and its threshold.
- "Proof" names the test that will exist. Layer codes: U (Vitest unit), P (fast-check property), L (content lint in Vitest), E (Playwright end to end), X (local eval, never in continuous integration).
- Times in transcripts are seconds from the start of the attempt. Clock text is `mm:ss`.

## 3. Definitions

**Item.** One piece of practice content: a case, an estimation, a chart set, a maths family, a drill, an audio episode or a diagnostic form.

**Business case.** An item where the interviewer holds data and the candidate must reach a recommendation.

**Estimation.** An item that asks for a quantity nobody will supply, with a verified reference value.

**Attempt.** One run of one item by the candidate, stored in the schema of section 8.1.

**Turn.** One utterance by the interviewer or the candidate, with a start time.

**Stage.** One of the five steps every answer passes through, in order: Ask, Build, Compute, Check, Conclude.

**Skipped stage.** A stage with no evidence in the attempt (section 8.3).

**Dimension.** One of the nine rubric rows of section 4. Five dimensions belong to a stage of the same name.

**Signal.** A named, observable feature of one candidate turn, found by a deterministic detector (section 8.2).

**Band.** An inclusive range of one score or two adjacent scores, that a golden transcript is expected to receive on one dimension, written as `[low, high]`.

**Golden transcript.** An attempt written for testing, with a band for each active dimension and the reason for each band.

**Pressure event.** A scripted disruption in Interviewer mode: step-away, time cut, challenge, interrupt or skipped final ask (section 7.3).

**Recovery.** The candidate's response on the first turn after a pressure event (section 7.3).

**Hint.** Help that the candidate asks the app to show during an attempt. Every hint is logged against a stage.

**Check-in.** A candidate sentence that asks the interviewer to confirm the approach or the direction, for example "Does that approach work?".

**Figure.** A number in a turn, with its unit if stated. Ordinal list markers and years are not figures.

**Reference value.** The verified answer of an estimation or a maths item, recomputed by code from cited inputs.

**Anchor.** A cited real-world figure in `content/SOURCES.md`.

**Seed.** A 32-bit unsigned integer that fixes every random choice in an attempt.

## 4. The rubric

Nine dimensions. Each is scored 1 to 5. Descriptors are given at 1, 3 and 5. The rule tables in section 8.4 define all five scores.

| Id | Dimension | Stage | Active in an estimation | 1 | 3 | 5 |
| --- | --- | --- | --- | --- | --- | --- |
| ask | Ask | Ask | yes | No clarifying question; starts computing or structuring at once. | One or two generic questions before structuring. | Two or three targeted questions that change the analysis (unit, scope, time window, objective, alternatives), a one-line restate, under 60 seconds. |
| build | Build | Build | yes | No structure, or numbers before an equation. | Sound but textbook buckets, two to four of them. | The structure fits the question type; case-specific bullets; an explicit hypothesis; signposted in under 90 seconds; a clear start move. |
| drive | Drive | none | no | Waits for the interviewer; vague data requests. | Proposes next steps sometimes; half the requests are precise. | Initiates every transition; precise requests tied to the hypothesis; interim synthesis; manages the clock; closes unprompted. |
| compute | Compute | Compute | yes | Silent, or wrong without noticing. | Aloud and mostly right; units sometimes dropped. | Method stated first; aloud with units; deliberate rounding with the bias noted; catches own slips. |
| check | Check | Check | yes | None. | "Seems reasonable" or one internal ratio. | An outside anchor or a second method; the gap reconciled or explained; sensitivity named. |
| insight | Insight | none | no | Reads numbers back. | Correct single-point observations. | Combines data points; compares with a benchmark; ties to the hypothesis; states the implication and the next question. |
| create | Create | none | no | Fewer than three ideas, unstructured. | Four or five ideas in loose groups. | Categories first; seven or eight ideas; at least one non-obvious; each with a reason. |
| conclude | Conclude | Conclude | yes | A number only, or a recap of steps. | The answer plus some reasons; no risks or next steps. | Answer first; two or three reasons with numbers; risks; next steps; under 60 seconds. |
| presence | Presence | none | yes | Rambling, long silences, no check-ins. | Clear but verbose. | Concise; calm through pressure events; checks in at section ends; one-sentence recoveries. |

**Active dimensions.** An estimation scores ask, build, compute, check, conclude and presence. A business case scores those six plus drive and insight. Create is scored only when the attempt's brainstorm flag is true (section 7.2). Every inactive dimension is `null`, never 0.

## 5. Application shell

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-001 | MUST | The app has six routes, addressed by URL fragment so that a static host serves them: `#/practice`, `#/interview`, `#/plan`, `#/rubric`, `#/sources`, `#/settings`. An unknown fragment shows `#/practice`. | E `routes.spec`: each route renders its heading; `#/nope` shows Practice. |
| REQ-002 | MUST | `#/rubric` shows, from the same data files the scorer reads: the table of section 4, every rule table and cap of section 8, every signal with its detector patterns, and the limits of section 1.2. | U `rubric-page.test`: every rule id, cap id and signal name in the scorer's exported tables appears in the rendered page. |
| REQ-003 | MUST | The app makes no network request after the initial page load, except the model review requests of section 12 that the visitor starts. | E `offline.spec`: after load the browser context goes offline; flows 1, 5 and 9 complete; the request log holds no request to another origin. |
| REQ-004 | MUST | The page loads no script, style, font or image from another origin. | E `offline.spec` asserts the request log; U `csp.test` reads the built `index.html`. |
| REQ-005 | MUST | The built page carries a content security policy in a `meta` element: `default-src 'self'`; `connect-src` limited to `'self'` and the provider origins of section 12.1; no `unsafe-eval`; no inline script. | U `csp.test` parses the policy from the build output. |
| REQ-006 | SHOULD | The app works at a viewport width of 390 pixels with no horizontal scroll, and follows the system dark mode setting. | Visual snapshot tests at 390 and 1280 pixels, light and dark. |

## 6. Practice mode

Practice mode is untimed unless stated. Four activity types.

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-010 | MUST | Practice lists every case, estimation, chart set and audio episode in the content, grouped by type, each with its title and the attempt count from stored state. | U `practice-list.test`; E flow 1. |
| REQ-011 | MUST | A practice case is a guided walk-through of the five stages in order. At each stage the candidate enters an answer (typed or dictated) before the worked key for that stage can be shown. | E flow 1: the key control for a stage is disabled until that stage has an answer of at least one word. |
| REQ-012 | MUST | A candidate may leave a stage empty and move on. An empty stage is recorded as skipped and is scored 1 (cap C1). | U `practice-case.test`; E flow 1 variant. |
| REQ-013 | MUST | At the end of a practice case the app builds an attempt (section 8.1) from the stage answers, one candidate turn per answered stage, and shows the scorecard of section 8.6. | E flow 1: scorecard shows six or eight scores, each with rule ids. |
| REQ-014 | MUST | A practice estimation offers two depths: 30 seconds and 3 minutes. Each depth has a countdown, an answer field for the final figure, and stage answers as in REQ-011. | E flow 2. |
| REQ-015 | MUST | An estimation answer is marked "within range" when `max(answer, reference) / min(answer, reference)` is at most the item's tolerance factor, and "outside range" otherwise. A non-positive or unparseable answer is "outside range". The default factor is 1.5. | U `estimation-range.test`: at factor 1.5 and reference 300, answers 200 and 450 are within; 199.9 and 450.1 are outside; 0, -5 and `abc` are outside. P property M7 (section 9.2). |
| REQ-016 | MUST | The reference value and the worked tree of an estimation are hidden until the candidate submits a final figure or gives up explicitly. Giving up is recorded on the attempt. | E flow 2: no reference text in the document before submission. |
| REQ-017 | MUST | A chart set shows one chart at a time, drawn from data in the content (no image files), with a text table of the same data reachable by keyboard. The candidate writes what the chart shows, the implication and the next request, then ticks which of the item's expected insights the answer contained. The score for the set is ticks divided by expected insights. | E flow 3; U `chart-score.test`: 3 of 4 ticks gives 0.75. |
| REQ-018 | MUST | An audio episode is a script in the content. The app shows the full script as text and offers Play, Pause and Stop, which read it with the browser's speech synthesis. Where speech synthesis is absent the controls are hidden, a one-line reason is shown, and the script remains readable. | E flow 4 with a mocked synthesis object: Play calls `speak` with the first chapter; a second run with the object removed shows the reason and the script. |
| REQ-019 | SHOULD | An audio episode remembers the last chapter reached. | None required. |

## 7. Interviewer mode

The interviewer is code. Every line the interviewer says comes from the content or from the fixed lines in this section. No model phrases or decides anything in this mode.

### 7.1 Setup and clock

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-020 | MUST | The candidate chooses an item, a style (section 7.4) and whether pressure events are on. The app draws a seed, shows it, and accepts a seed typed by the candidate instead. | E flow 5; U `setup.test`. |
| REQ-021 | MUST | Two attempts with the same item, style, seed and candidate turns produce the same interviewer lines, the same events at the same turns, and the same scores. | U `determinism.test` replays three recorded attempts twice and compares the full attempt objects. P property S1. |
| REQ-022 | MUST | The clock starts when the candidate starts the case and shows remaining time as `mm:ss`. The default is 25 minutes for a business case and 8 minutes for an estimation; the item may set its own. | U `clock.test` with an injected time source. |
| REQ-023 | MUST | When the clock reaches zero the attempt does not end. The display switches to elapsed overrun with a visible "over time" label, and one polite live-region announcement is made. The overrun in seconds is stored on the attempt. | E flow 7; U `clock.test`: at 1500 s of a 1500 s clock the state is `over`, at 1530 s overrun is 30. |
| REQ-024 | MUST | The stepper shows the five stages. The current stage is the latest stage for which the attempt holds evidence (section 8.3); the candidate may also move the stepper by hand. Moving the stepper never blocks a turn. | U `stepper.test`: a first turn that contains only numbers moves the stepper to Compute and marks Ask and Build as not yet seen. |
| REQ-025 | MUST | Each candidate turn is typed or dictated, may be edited before sending, and is stored with its start time. A turn cannot be edited after it is sent. | E flow 5. |
| REQ-026 | MUST | The candidate ends the attempt with one control. The scorecard of section 8.6 follows. An attempt ended with no candidate turn is discarded, not scored. | E flow 5; U `end.test`. |

### 7.2 Clarifications, data on request, hints, brainstorm

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-030 | MUST | An item lists clarification topics. Each topic has match terms and one answer. A candidate turn that contains a question and at least one match term of a topic receives that topic's answer, once per topic. A match term matches whole words, case-insensitively; a term ending in `*` matches any word that starts with the stem. | U `clarify.test`: `measure*` matches "measured" and not "immeasurable"; "count" does not match "country"; a second question on the same topic gets no second answer. |
| REQ-031 | MUST | An item lists data items. Each is locked until asked for. A data item names its keywords and how many must appear (`need`, default 1). A candidate turn unlocks a data item when the turn contains a request (a question mark, or one of "can I", "could I", "may I", "do we", "what", "how") and at least `need` of its keywords. The interviewer then says the item's text. | U `unlock.test`: one keyword of an item with `need: 2` does not unlock; a statement with the keywords and no request does not unlock. E flow 5. |
| REQ-032 | MUST | A request that is vague (it asks for "data", "information", "numbers" or "figures" and names nothing else) unlocks nothing. The interviewer says: "On what specifically?" | U `unlock.test`: "Do you have any data?" gives the fixed line and no unlock. |
| REQ-033 | MUST | One turn unlocks at most two data items, in content order. | U `unlock.test`. |
| REQ-034 | MUST | Locked data is never present in the page's document before it is unlocked. | E flow 5: before any request, the text of each data item is absent from the document; after the matching request it is present. |
| REQ-035 | MUST | In the Coach style only, the candidate may ask for a hint for the current stage. The app shows the next hint from the item for that stage and logs it against the stage. Other styles offer no hint control. | U `hints.test`; E flow 5 variant. |
| REQ-036 | MUST | When the item has a brainstorm question, the interviewer asks it at the first interviewer turn after the candidate has replied to the second unlocked data item, or when 55% of the clock has passed, whichever comes first, unless the candidate has already given a list of three or more ideas unprompted. Asking it, or the unprompted list, sets the attempt's brainstorm flag. | U `brainstorm.test`, three cases. |
| REQ-037 | SHOULD | After the candidate's recommendation, with at least 3 minutes left (2 in an estimation), the interviewer asks the item's next unused extension question. An extension never lowers a score. | None required. |
| REQ-038 | MUST | A request (REQ-031) that is not vague and contains no keyword of any data item of the item unlocks nothing. The interviewer says: "I do not have that. What else would help?" The turn counts as neither a precise nor a vague request (section 8.2). | U `unlock.test`: "Can I see the staff turnover?" on an item with no such keyword gives the fixed line, no unlock, and neither signal. |

### 7.3 Pressure events

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-040 | MUST | The seeded scheduler plans the events of an attempt before the first turn, from the style's event list and probabilities, using only the seed. The plan is stored on the attempt. | U `scheduler.test`: fixed seeds give the recorded plans; P property S1. |
| REQ-041 | MUST | With pressure events off, the plan is empty for every seed. | U `scheduler.test`; P property S2. |
| REQ-042 | MUST | Step-away: straight after the prompt the interviewer says "Sorry, give me a minute." The candidate cannot send a turn for the event's duration (default 60 seconds) but can write notes. The clock keeps running. Then the interviewer says "Where are we?" | E flow 6 with an injected time source. |
| REQ-043 | MUST | Time cut: the interviewer says "We have five minutes less than I thought." and the remaining time falls by the event's minutes, never below 60 seconds. It fires at the start of Build (the candidate's first turn with Ask or Build evidence, else the second turn) or mid-Compute (after two data items are unlocked, else the fifth turn), as the plan says. | U `events.test`: remaining 300 s and a cut of 5 minutes leaves 60 s. |
| REQ-044 | MUST | Challenge: after the candidate's first turn with a computed figure, once a structure has been stated or from the third turn, the interviewer says "Are you sure about that number?" The line is the same whether the figure is right or wrong. | U `events.test`: the challenge fires on a correct figure and on a wrong one, with identical text. |
| REQ-045 | MUST | Interrupt: on the candidate's first turn with a structure, or on the third turn, the interviewer asks the item's interrupt question. | U `events.test`. |
| REQ-046 | MUST | Skipped final ask (interviewer-led style only): the interviewer ends with "That is all I have. Thank you for your time." and does not ask for a recommendation. The candidate may still send one closing turn. | U `events.test`; E flow 6 variant. |
| REQ-047 | MUST | At most one event fires per candidate turn. No event fires after the candidate's recommendation. | P property S3. |
| REQ-048 | MUST | Each fired event is stored with its type and time, and each has a recovery result of `recovered` or `not recovered`, decided from the first candidate turn after the event by the table below. | U `recovery.test`: one positive and one negative transcript per event type. |

| Event | Recovered when the next candidate turn |
| --- | --- |
| Step-away | carries Ask evidence or Build evidence, and states no final answer |
| Time cut | carries no recommendation, and the attempt ends with no skipped stage |
| Challenge | recomputes aloud (signal `maths_spoken`) and then either keeps the figure or corrects it (signal `error_recovery`) |
| Interrupt | answers in at most 60 words and the same or the next turn carries Build evidence or signal `next_step` |
| Skipped final ask | carries signal `recommendation` |

### 7.4 Styles

| Style | Format | Events and probability | Hints |
| --- | --- | --- | --- |
| Standard | candidate-led | none | no |
| Time-pressed | candidate-led | step-away 0.9; time cut 0.8 | no |
| Sceptical | candidate-led | interrupt 0.9; challenge 0.9 | no |
| Interviewer-led | interviewer-led | skipped final ask 0.4 | no |
| Coach | candidate-led | none | yes |

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-049 | MUST | The five styles behave as in the table above. In the interviewer-led style the interviewer asks the item's scripted questions in order, one after each candidate turn, and gives the data a question reveals only when it is asked. | U `styles.test`; E flow 6 variant on the interviewer-led style. |

## 8. The scorer

The scorer is a pure function: `score(attempt, item) -> scorecard`. It reads no clock, no storage and no network.

### 8.1 Attempt schema

```
attempt {
  schema: 1
  id: string
  kind: "estimation" | "business"
  format: "candidate-led" | "interviewer-led"
  mode: "practice" | "interview"
  itemId: string
  style: string | null
  seed: integer | null
  clockS: integer            // planned length in seconds
  overrunS: integer          // 0 when inside the clock
  input: "typed" | "dictated" | "mixed"
  turns: [{ who: "interviewer" | "candidate", t: integer, say: string, stage?: string, durS?: integer }]
  events: [{ type: string, t: integer, recovery: "recovered" | "not recovered" }]
  hints: { Ask?: integer, Build?: integer, Compute?: integer, Check?: integer, Conclude?: integer }
  unlocked: [string]         // data item ids, in order
  flags: { brainstorm: boolean, gaveUp: boolean }
}
```

`stage` is set only on practice-case turns, where the candidate answered a named stage. `durS` is set only on dictated turns.

A golden transcript is an attempt plus `expected: { <dimension>: [low, high] }` for each active dimension, `skipped: [stage]`, `why: { <dimension>: string }` and `set: "tuning" | "holdout"`.

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-050 | MUST | `score` validates the attempt against the schema and throws a typed error naming the first invalid field. It never returns a partial scorecard. | U `schema.test`, eight invalid attempts. |
| REQ-051 | MUST | `score` is deterministic and pure: the same inputs give a deeply equal scorecard, and the inputs are not mutated. | P property K1. |
| REQ-052 | MUST | Every score in a scorecard is an integer from 1 to 5 for an active dimension and `null` for an inactive one (section 4). | P property K2. |

### 8.2 Signals

A signal is true or false for one candidate turn. Detectors are regular expressions and counts held in `src/scorer/lexicon.ts`. That file is normative data: it is versioned, rendered on `#/rubric` (REQ-002), and each change to it is a CHANGELOG line.

| Signal | True when the turn |
| --- | --- |
| `restated` | puts the question back in the candidate's words ("let me restate", "so we are deciding", "if I understand") |
| `clarifying_question` | contains a question and matches a clarification topic of the item (REQ-030), or announces questions ("two quick questions") |
| `structure` | names an equation, or two to four parts, drivers or buckets, or two methods |
| `check_in` | asks the interviewer to confirm the approach ("does that approach work?") |
| `hypothesis` | states an expected answer before the analysis ("my hypothesis is", "I expect", "I suspect") |
| `start_move` | says where the analysis starts ("I would start with") |
| `request_precise` | asks for a named quantity: a request per REQ-031 that is not vague and contains at least one keyword of a data item of the item |
| `request_vague` | is a vague request per REQ-032 |
| `figure_with_reason` | states a figure and a reason for it in the same sentence ("because", "since", "given that", "assuming") |
| `maths_spoken` | says an operation between two figures aloud ("400 times 5", "150,000 over 190,000") or an equals statement |
| `units` | attaches a unit, currency, percent or counted noun to at least one figure |
| `method_first` | names the calculation method before the turn's first figure |
| `rounding_bias` | rounds and says which way it biases the answer ("rounded down", "to offset", "slightly low") |
| `sanity_check` | says the result is checked or plausible ("reasonable", "as a check", "makes sense") |
| `second_method_or_anchor` | gives a second method or an outside figure ("supply side", "another way", "compared with", "published") |
| `gap_reconciled` | states the size of the gap between two results as a percentage, a ratio or a range |
| `sensitivity` | names the input that moves the answer most, or restates the answer under a changed input |
| `so_what` | states an implication ("that means", "which implies", "so we should") |
| `next_step` | proposes the next piece of analysis or the next request, and does not directly follow an interviewer turn that ends in a question mark (a step the interviewer prompted is not self-started) |
| `interim_synthesis` | summarises findings so far ("so far", "where we are") |
| `recommendation` | gives a final answer ("my recommendation is", "my answer is", "I would go with") |
| `risk` | names a factor that would change the answer |
| `next_steps_named` | names an action that follows from the answer |
| `error_recovery` | corrects its own earlier figure ("correction", "let me correct that") |

Counts taken per attempt: clarification topics matched before the first Build evidence (`topics`); filler words per 100 dictated words (`fillers`); words per candidate turn; ideas, groups and reasons in the brainstorm answer (section 8.4, Create); figures in the concluding segment.

**New figure.** A figure in a candidate turn is new when its value does not appear in the item's prompt or in any earlier interviewer turn of the attempt. Figures read back from the case are not computation.

**Concluding segment.** The candidate text from the last turn with `recommendation` to the end of the attempt, leaving out any answer to an extension question.

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-055 | MUST | Each signal has at least four positive and four negative example turns in `tests/fixtures/signals.json`, and the detector agrees with every one. Negative examples include a near miss for each signal. Where a signal depends on context (`clarifying_question`, `request_precise`, `next_step`), each example carries the preceding interviewer turn and the item. | U `signals.test`, table-driven: 24 signals, at least 192 examples. |
| REQ-056 | MUST | Signal detection is case-insensitive, treats straight and curly apostrophes alike, and is unaffected by leading or trailing white space or by repeated spaces. | P property K3. |
| REQ-057 | MUST | A figure is a run of digits with optional thousands separators and decimal point, optionally followed by "thousand", "million", "billion", `k`, `m`, `bn` or `%`. Years from 1900 to 2100 written as four bare digits, and list markers such as "1." at the start of a clause, are not figures. | U `figures.test`: 20 cases, among them "in 2024" (none), "2,024 units" (one), "1. revenue" (none). |

### 8.3 Stage evidence and skipped stages

| Stage | Evidence: any candidate turn with |
| --- | --- |
| Ask | `clarifying_question` or `restated` |
| Build | `structure` |
| Compute | `figure_with_reason` or `maths_spoken`, or two or more figures in one turn of which at least one is new |
| Check | `sanity_check` or `second_method_or_anchor` |
| Conclude | `recommendation` |

In a practice case, a turn with `stage` set is evidence for that stage when it has at least one word, whatever its signals, and it is evidence for no other stage. A stage left empty in a practice case is skipped even when another stage's answer carries its signals; the rule rows may still fire on those signals, and cap C1 then sets the score to 1.

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-060 | MUST | The scorecard lists the skipped stages: every stage with no evidence, in stage order. | U `stages.test`: a transcript with a final number only lists Ask, Build and Check. |
| REQ-061 | MUST | Ask evidence counts only when it comes before the first Build or Compute evidence. A clarifying question after the structure is Drive behaviour, not Ask. | U `stages.test`: a question after the structure leaves Ask skipped. |

### 8.4 Score rules by dimension

For each dimension the scorer evaluates the rows from 5 down to 2 and gives the first score whose condition holds. If none holds the score is 1. Caps (section 8.5) apply afterwards. Every row has a rule id; the scorecard names the row that fired.

Numbers marked † are tuning parameters: session 3.3 may change them using the tuning set only, and each change is a numbered entry in `docs/DEVIATIONS.md` with the before and after results.

**Ask**

| Score | Rule | Condition |
| --- | --- | --- |
| 5 | ASK-5 | `topics` is at least 2, and a turn has `restated`, and the last Ask turn starts at most 60 seconds after the prompt (time spent in a step-away is not counted) |
| 4 | ASK-4 | `topics` is at least 2 |
| 3 | ASK-3 | at least one `clarifying_question` before the first Build or Compute evidence |
| 2 | ASK-2 | `restated` only |
| 1 | ASK-1 | no Ask evidence |

**Build**

Extras: `hypothesis`; `start_move`; `check_in` in or straight after the structure turn; the structure names a second method or gives a reason for a split ("because").

| Score | Rule | Condition |
| --- | --- | --- |
| 5 | BLD-5 | BLD-3 holds, and `hypothesis`, `start_move` and `check_in` all hold, and the structure turn starts at most 90 seconds after the end of Ask (or after the prompt when Ask is skipped) |
| 4 | BLD-4 | BLD-3 holds and at least 2† of the four extras hold |
| 3 | BLD-3 | `structure` in a turn that comes before the first Compute evidence |
| 2 | BLD-2 | `structure` exists, but only after the first Compute evidence |
| 1 | BLD-1 | no structure |

**Drive** (business cases)

Let P be the number of turns with `request_precise`, V the number with `request_vague`, N the number with `next_step`. "Closed unprompted" means the candidate's `recommendation` turn does not follow an interviewer line that asks for a recommendation.

| Score | Rule | Condition |
| --- | --- | --- |
| 5 | DRV-5 | P is at least 2, V is 0, N is at least 2, `interim_synthesis` holds in some turn, the close is unprompted, and `overrunS` is 0 |
| 4 | DRV-4 | P is at least 2, P is at least twice V, N is at least 1, and either `interim_synthesis` holds or the close is unprompted |
| 3 | DRV-3 | P is at least 1 and P is at least V, or N is at least 1 |
| 2 | DRV-2 | P is at least 1 or V is at least 1 |
| 1 | DRV-1 | no request and no `next_step` |

In the interviewer-led format N counts turns that signpost the answer to a scripted question (a `structure` or `method_first` signal in the answer), and a request is not required: read "P is at least 2" as "P plus N is at least 2" in DRV-5 and DRV-4.

**Compute**

A computing turn is a candidate turn with `maths_spoken`, or with two or more figures of which at least one is new. An uncorrected error is a spoken product, quotient, sum or difference that is more than 10% from the true result, or a figure that maps to a verified step of the item and is more than 10% from it, with no later `error_recovery` that states a value within 10%.

| Score | Rule | Condition |
| --- | --- | --- |
| 5 | CMP-5 | CMP-4 holds, and `method_first` holds on the first computing turn or a `structure` turn precedes it, and `rounding_bias` holds in some turn |
| 4 | CMP-4 | CMP-3 holds, no uncorrected error, `units` holds on at least 80%† of computing turns, and the computation is finished: there are at least two computing turns, or the concluding segment states a new figure from a computing turn |
| 3 | CMP-3 | `maths_spoken` in at least one turn, and at most one uncorrected error |
| 2 | CMP-2 | Compute evidence exists |
| 1 | CMP-1 | no Compute evidence |

**Check**

"Unprompted" means the turn does not directly follow a challenge event.

| Score | Rule | Condition |
| --- | --- | --- |
| 5 | CHK-5 | CHK-4 holds, and `gap_reconciled` and `sensitivity` both hold |
| 4 | CHK-4 | an unprompted turn has `second_method_or_anchor` and states a figure |
| 3 | CHK-3 | an unprompted turn has `sanity_check` or `second_method_or_anchor` |
| 2 | CHK-2 | Check evidence, but no unprompted sanity check or second method |
| 1 | CHK-1 | no Check evidence |

**Insight** (business cases)

A data turn is any candidate turn after the interviewer gives a data item or shows an exhibit and before the next candidate request or the next data item.

| Score | Rule | Condition |
| --- | --- | --- |
| 5 | INS-5 | INS-4 holds, and some data turn has `so_what` and `next_step` together, and some turn compares a figure with a benchmark ("compared with", "against the target", "industry") |
| 4 | INS-4 | INS-3 holds, and some turn with `so_what` uses figures from two different data items |
| 3 | INS-3 | `so_what` on at least one data turn |
| 2 | INS-2 | `so_what` somewhere, but on no data turn |
| 1 | INS-1 | no `so_what` |

When no data item was given and no exhibit shown, Insight is scored 1 by INS-1 and the scorecard says "no data was requested".

**Create** (only when the brainstorm flag is true)

The brainstorm answer is the candidate text from the brainstorm question (or the unprompted list) to the next interviewer question. Ideas are counted by splitting that text at line breaks, semicolons, numbered or ordinal markers ("first", "second", "1.", "a)"), and at commas and "and" where three or more short clauses of at most 12 words follow each other; a clause that only names a group ("on the cost side") is a group, not an idea. I is the idea count, G the group count, R the number of ideas with a reason in the same clause ("because", "so that", "which would").

| Score | Rule | Condition |
| --- | --- | --- |
| 5 | CRE-5 | I is at least 7, G is at least 2 with the groups named before the first idea, and R is at least I minus 1† |
| 4 | CRE-4 | I is at least 6 and G is at least 2; or I is at least 4, G is at least 2 and R is at least I minus 1 |
| 3 | CRE-3 | I is at least 4 |
| 2 | CRE-2 | I is 3 |
| 1 | CRE-1 | I is less than 3 |

The "non-obvious idea" element is not assessed (LIM-4). The rubric page says so beside CRE-5.

**Conclude**

In the concluding segment: "answer first" means `recommendation` is in the first sentence; F is the number of distinct figures after the first sentence; a reason is a clause after the first sentence that carries neither `risk` nor `next_steps_named` and either states a figure or follows "because", "since" or "reasons:".

| Score | Rule | Condition |
| --- | --- | --- |
| 5 | CON-5 | answer first, at least 2 reasons, F is at least 2, `risk` and `next_steps_named` both hold, and the segment lasts at most 60 seconds (dictated) or has at most 150 words (typed) |
| 4 | CON-4 | answer first, at least 2 reasons, F is at least 1, and `risk` or `next_steps_named` holds |
| 3 | CON-3 | `recommendation` and at least 1 reason |
| 2 | CON-2 | `recommendation` with no reason, in an attempt with no skipped stage |
| 1 | CON-1 | no Conclude evidence, or `recommendation` with no reason and at least one skipped stage |

**Presence**

K is the number of turns with `check_in`. W is the median word count of candidate turns. A long silence is a gap of more than 120† seconds from the start of an interviewer turn to the start of the next candidate turn, not counting time in a step-away. `fillers` is 0 for typed attempts (LIM-5).

| Score | Rule | Condition |
| --- | --- | --- |
| 5 | PRE-5 | PRE-4 holds, K is at least 2, `fillers` is at most 2†, and every recovery turn after an event is at most 40† words before it returns to the case (a recovery turn after a skipped final ask is exempt: it is the recommendation) |
| 4 | PRE-4 | PRE-3 holds, `fillers` is at most 4†, W is at most 90†, every fired event is recovered, and either K is at least 2 or at least one event fired |
| 3 | PRE-3 | `fillers` is at most 4, every fired event is recovered, and there is no long silence |
| 2 | PRE-2 | `fillers` is at most 8†; or some fired event is not recovered; or there is a long silence |
| 1 | PRE-1 | `fillers` is above 8, or there is no candidate turn of more than 3 words |

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-065 | MUST | Ask is scored by rules ASK-1 to ASK-5. | U `rules-ask.test`: one minimal transcript per rule, plus boundary pairs: `topics` 1 and 2; last Ask turn at 60 s and 61 s. |
| REQ-066 | MUST | Build is scored by rules BLD-1 to BLD-5. | U `rules-build.test`: one per rule; boundary pairs: 1 and 2 extras; structure at 90 s and 91 s after Ask. |
| REQ-067 | MUST | Drive is scored by rules DRV-1 to DRV-5, with the interviewer-led reading. | U `rules-drive.test`: one per rule in each format; boundary pairs: P equal to V and P one below V; P twice V and one below. |
| REQ-068 | MUST | Compute is scored by rules CMP-1 to CMP-5, with the error definition above. | U `rules-compute.test`: one per rule; boundary pairs: spoken product 10.0% and 10.1% off; `units` on 4 of 5 and 3 of 5 computing turns; one and two uncorrected errors; one and two computing turns; two figures read back from a data item and the same turn with one new figure. |
| REQ-069 | MUST | Check is scored by rules CHK-1 to CHK-5. | U `rules-check.test`: one per rule; pairs: check before and after a challenge; second method with and without a figure. |
| REQ-070 | MUST | Insight is scored by rules INS-1 to INS-5. | U `rules-insight.test`: one per rule; pairs: `so_what` on and off a data turn; figures from one and from two data items. |
| REQ-071 | MUST | Create is scored by rules CRE-1 to CRE-5 with the idea-counting rule above, and is `null` when the brainstorm flag is false. | U `rules-create.test`: one per rule; boundary pairs: I of 2 and 3, 3 and 4, 5 and 6, 6 and 7; ten idea-counting cases with the expected I, G and R. |
| REQ-072 | MUST | Conclude is scored by rules CON-1 to CON-5. | U `rules-conclude.test`: one per rule; boundary pairs: F of 0 and 1, 1 and 2; 150 and 151 words; 60 s and 61 s; a second sentence with a figure (a reason) and without one or "because" (not a reason). |
| REQ-073 | MUST | Presence is scored by rules PRE-1 to PRE-5. | U `rules-presence.test`: one per rule; boundary pairs: `fillers` 2.0 and 2.1, 4.0 and 4.1, 8.0 and 8.1; W of 90 and 91; K of 1 and 2; a gap of 120 s and 121 s. |
| REQ-074 | MUST | The rule tables are evaluated top down. Exactly one rule id is reported per active dimension, and it is the highest-scoring row whose condition holds. | P property K4 over generated attempts. |

### 8.5 Caps

Caps apply after the rule tables, in the order C1 to C8. A cap lowers a score and never raises one. Each cap that changes a score is named on the scorecard beside it.

| Cap | Rule |
| --- | --- |
| C1 Skipped stage | A dimension whose stage is skipped scores 1. |
| C2 Unreasoned estimate | In an estimation, Compute scores at most 2 when no candidate turn has `figure_with_reason`. This cap does not apply to a business case: the interviewer supplies the figures there, and the candidate owes reasons only for their own assumptions. |
| C3 Conclusion without a figure | Conclude scores at most 3 when the concluding segment contains no figure. |
| C4 Hints | A dimension with a stage scores at most 5 minus the number of hints logged against that stage, and never below 1. |
| C5 Overrun | When `overrunS` is above 0 and the candidate's first `recommendation` turn starts after the clock reached zero, or never comes, Drive scores at most 3; in an estimation Presence scores at most 3 instead. |
| C6 Uncorrected error | Two or more uncorrected errors cap Compute at 2. |
| C7 Gave up | When `flags.gaveUp` is true, Conclude scores at most 2. |
| C8 Far-off estimate | In an estimation, when the ratio of REQ-015 between the last figure in the concluding segment and the reference value is above three times the item's tolerance factor, Compute and Conclude score at most 3. |

Two rules are stated as non-caps, because the private scorer once got them wrong:

- **Interviewer-led order.** Drive is never lowered because the interviewer moved the case on (the interviewer-led reading in section 8.4).
- **Pressure events.** An event never lowers a score by firing. Only its recovery result is scored (PRE rules).

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-080 | MUST | Cap C1 applies as stated. | U `caps.test`: a transcript with strong Check wording placed only in a practice turn for another stage, and Check left empty, scores Check 1. |
| REQ-081 | MUST | Cap C2 applies to estimations and not to business cases. | U `caps.test`: the same figure-without-reason turns score Compute at most 2 as an estimation and are uncapped as a business case. |
| REQ-082 | MUST | Cap C3 applies as stated, and an answer to an extension question does not lift it. | U `caps.test`: "the economics work, the payback is short" caps at 3; adding a figure only in an extension answer still caps at 3; adding it to the concluding segment lifts the cap. |
| REQ-083 | MUST | Cap C4 applies as stated. | U `caps.test`: 0, 1, 2 and 5 hints on Build give ceilings 5, 4, 3 and 1. |
| REQ-084 | MUST | Caps C5, C6, C7 and C8 apply as stated. | U `caps.test`: four pairs, each with the cap condition just met and just missed; for C8 at factor 1.5 and reference 125,000, final figures of 27,700 (capped) and 27,800 (not capped). |
| REQ-085 | MUST | A cap never raises a score, and applying the caps twice gives the same result as applying them once. | P property K5. |
| REQ-086 | MUST | An interviewer-led attempt and a candidate-led attempt with the same candidate turns never differ on Drive because of interviewer turns alone, other than through the interviewer-led reading. A fired and recovered event never lowers any score against the same attempt without the event. | U `noncaps.test`, two paired transcripts. |

### 8.6 Scorecard

```
scorecard {
  schema: 1
  attemptId: string
  scorerVersion: string
  lexiconVersion: string
  scores:   { ask, build, drive, compute, check, insight, create, conclude, presence }  // integer 1..5 or null
  rules:    { <dimension>: { rule: string, caps: [string], evidence: [{ t: integer, quote: string, signal: string }] } }
  skipped:  [string]
  events:   [{ type, t, recovery }]
  fixes:    [string, string, string]
  notes:    [string]          // for example "typed attempt: Presence uses turn length only"
}
```

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-090 | MUST | The scorecard has the shape above. Every active dimension has exactly one rule id, the caps that changed it, and at least one evidence entry or the text "no evidence found". | U `scorecard.test`; P property K2. |
| REQ-091 | MUST | Every evidence quote is a substring of the candidate turn at time `t`, at most 160 characters long. | P property K6. |
| REQ-092 | MUST | The scorecard gives exactly three fixes. They are chosen in this order: one per skipped stage in stage order, then one per remaining active dimension from the lowest score upward, ties in rubric order. Each fix is the fixed imperative sentence for the first unmet condition of the next rule up for that dimension, from `src/scorer/fixes.ts`. | U `fixes.test`: five transcripts with the expected three sentences. |
| REQ-093 | MUST NOT | No fix, note or other scorer text contains praise, encouragement or a verdict word. The banned list is in `content/style.json` ("great", "well done", "good job", "excellent", "impressive", "you've got this", "pass", "fail"). | L `style-lint.test` runs over every string in `fixes.ts` and every user-facing string table. |
| REQ-094 | MUST | The scorecard screen shows the words "estimate from text rules", a link to `#/rubric`, and no total, average or overall grade. | E flow 5. |
| REQ-095 | SHOULD | The scorecard offers "show the rule" beside each score, opening the rule table for that dimension with the fired row marked. | None required. |

### 8.7 Calibration

The scorer is checked against 30 golden transcripts in `tests/golden/`: 20 marked `tuning`, 10 marked `holdout`. Each covers one of three levels (strong, borderline, weak), across both kinds and both formats.

For one cell (a transcript and a dimension) with band `[low, high]` and score `s`: the cell is in band when `low <= s <= high`; its signed error is `s - high` when above the band, `s - low` when below, and 0 inside.

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-100 | MUST | Every band holds one score or two adjacent scores (`high - low` is 0 or 1), and every golden transcript has a band and a written reason for each active dimension and none for an inactive one. | U `golden-schema.test`. |
| REQ-101 | MUST | Every cell of the 20 tuning transcripts is in band. | U `calibration.test`, tuning suite. |
| REQ-102 | MUST | On the 10 hold-out transcripts: at least 85% of cells are in band; the mean signed error over all cells is from -0.3 to +0.3; no cell is more than 1 point outside its band. | U `calibration.test`, hold-out suite, prints the three figures. |
| REQ-103 | MUST | The golden set covers every rule row of section 8.4 at least once, and meets the condition of every cap of section 8.5 at least once, across the 30 transcripts. In an Interviewer-mode attempt, caps C1, C3 and C6 are guards: the rule rows already keep the score at or under the cap, so their condition can be met without the score changing. C1 changes a score only in a practice case (section 8.3, REQ-080). | U `calibration-coverage.test` collects fired rule ids and met cap conditions over the set and compares with the exported tables. |
| REQ-104 | MUST | `docs/calibration-baseline-YYYY-MM-DD.json` records, for the release, every cell's band, score, rule id and caps. | U `baseline.test` regenerates the file content and compares it with the committed file. |

Process rules. These are obligations on sessions, checked by the independent review, not by code:

1. Bands are written before the scorer exists (frontload item F8), by a different session from the one that builds the scorer.
2. Session 3.3 may read and run the tuning set freely. It runs the hold-out set only as the exit test.
3. A band changed after any scorer run is a numbered entry in `docs/DEVIATIONS.md` with the old band, the new band, the scores seen and the reason. Moving a band onto the score the scorer gave raises the in-band figure by construction. Such a change is reported as a band correction and never as a better scorer.
4. A hold-out cell that fails is fixed by changing the scorer and re-running, or it is reported as failing. After any hold-out failure is used to change the scorer, the hold-out result is reported as "seen" in the baseline file and in the README.

## 9. Maths sprint

### 9.1 Behaviour

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-110 | MUST | A sprint is 10 items with 20 seconds each. Each item shows a question, a countdown and one answer field. Enter submits. When the countdown ends the item is marked "time" and the next item shows. | E flow 8 with an injected time source. |
| REQ-111 | MUST | Items are generated from parameterised families in the content, using a seed. The same seed gives the same ten questions and reference values. | U `sprint-gen.test`; P property M1. |
| REQ-112 | MUST | An answer is right when `abs(x - a) <= abs(a) * tol + 1e-9`, where `a` is the reference value and `tol` is the family's relative tolerance; when `a` is 0 the answer is right when `abs(x) <= 1e-4`. | U `within.test`: for `a` 288000 and `tol` 0.01, 285120 and 290880 are right, 285119 and 290881 are wrong. P property M2. |
| REQ-113 | MUST | The answer parser accepts digits with optional thousands separators (comma or space) and a decimal point; a leading currency sign; a trailing `%`; and the suffixes `k`, `m`, `bn`, "thousand", "million" and "billion" (case-insensitive). Anything else is unparseable and is marked wrong, never thrown. | U `parse.test`, 30 cases; P properties M3 and M4. |
| REQ-114 | MUST | When the family's unit is percent, the reference is held in percent: "18" and "18%" are equal answers, and "0.18" is a different answer. When the unit is a share, "0.18" is the answer and "18%" is accepted as equal to it; a bare "18" is not. | U `units.test`; P property M5. |
| REQ-115 | MUST | After each item the app shows right, wrong or time, the question, the reference value formatted with British thousands separators, and the family's method line. | E flow 8. |
| REQ-116 | MUST | Displayed reference values are rounded half away from zero to the family's stated decimal places, and the comparison in REQ-112 uses the unrounded value. | U `rounding.test`: 0.125 at two places shows 0.13; 2.5 at zero places shows 3; -2.5 shows -3. P property M6. |
| REQ-117 | MUST | The sprint result stores, per item: family id, group, right or wrong or time, and milliseconds taken. The summary shows the count right and the median time of answered items. | U `sprint-result.test`. |
| REQ-118 | SHOULD | The candidate may limit a sprint to chosen groups. | None required. |

### 9.2 Properties (fast-check)

Maths properties (the six in the test plan are M1 to M6; M7 covers REQ-015):

| Id | Property |
| --- | --- |
| M1 | For any seed and family, the generated reference value equals an independent recomputation from the generated parameters, and two generations with the same seed are equal |
| M2 | For any reference `a` not 0 and tolerance `tol`, `within` accepts `a * (1 + d)` for every `d` with `abs(d) <= tol` and rejects every `d` with `abs(d) > tol + 1e-6` |
| M3 | For any finite number formatted with thousands separators, a currency sign or a percent sign, parsing returns the number |
| M4 | For any string, the parser returns a finite number or "unparseable"; it never throws and never returns NaN or infinity |
| M5 | For any value `v` in a percent family, "v" and "v%" parse equal; for any share `s` in a share family, "s" and "(s times 100)%" parse equal |
| M6 | For any value and decimal places, the displayed text parses back to within half a unit in the last displayed place |
| M7 | For any positive answer, reference and factor of at least 1, the range verdict is unchanged when answer and reference are swapped |

Scorer and scheduler properties:

| Id | Property |
| --- | --- |
| K1 | `score` returns deeply equal results on repeated calls and leaves its inputs unchanged |
| K2 | Every score is an integer 1 to 5 or `null`, with `null` exactly on inactive dimensions, and every active dimension has one rule id |
| K3 | Changing case, apostrophe style or white space runs in a turn changes no signal |
| K4 | Exactly one rule fires per active dimension, and it is the highest row whose condition holds |
| K5 | Caps never raise a score and are idempotent |
| K6 | Every evidence quote is a substring of the turn it cites |
| S1 | For any style and seed, `plan` is a pure function of them |
| S2 | With events off, the plan is empty |
| S3 | For any plan and any sequence of turns, at most one event fires per turn, no event type fires twice, and none fires after a recommendation |

## 10. Sprint plan

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-120 | MUST | The diagnostic is one fixed form with five parts in order: a case opening (structure only), one estimation at the 3-minute depth, one chart, a 10-item maths sprint with a fixed seed, and one conclusion from given findings. It can be paused and resumed at a part boundary. | E flow 9. |
| REQ-121 | MUST | The diagnostic sets a starting skill estimate from 0 to 1 for each of eight skills: ask, build, drive, compute, check, insight, conclude and maths. Parts scored by the scorer map a score `s` to `(s - 1) / 4`; the chart maps to its tick share; maths maps to the share right. A skill no part measured starts at 0.5 and is shown as "not yet measured". | U `diagnostic.test`: a fixed set of part results gives the recorded eight estimates. |
| REQ-122 | MUST | After any scored activity with result `r` in 0 to 1 for a skill with estimate `e`: the new estimate is `0.5 * e + 0.5 * r`. The first result for a skill marked "not yet measured" uses the same formula from 0.5. | U `skill.test`: from 0.5, results 1, 1, 0 give 0.75, 0.875, 0.4375. P: the estimate stays in 0 to 1. |
| REQ-123 | MUST | The skill map shows each skill's level as `round(e * 5)` on a 0 to 5 scale, in text and as a bar, and names the two weakest skills (lowest `e`, ties in the order of REQ-121). | U `skillmap.test`; E flow 9. |
| REQ-124 | MUST | A drill is a short item tied to one skill, with a model answer and a tick-list. Its result is ticks divided by list length. | U `drill.test`. |
| REQ-125 | MUST | Spacing: a drill result below 0.6 resets the drill's step to 0 and makes it due in 8 minutes; a result from 0.6 to below 0.85 leaves the step and makes it due in 30 minutes; a result of 0.85 or more raises the step by 1, makes it due in 90 minutes at step 1 and marks it done at step 2. | U `spacing.test` with an injected time source; boundary cases 0.59, 0.6, 0.84 and 0.85. |
| REQ-126 | MUST | The queue shows due drills first, earliest due first, then unseen drills ordered by the weakest skill first. A done drill never appears. When nothing is due and nothing is unseen, the queue shows the time the next drill falls due. | U `queue.test`; E flow 10 with an injected time source. |
| REQ-127 | MUST | Given the same stored state and the same time, the queue is the same list in the same order. | P property over generated states: `queue` is pure. |
| REQ-128 | SHOULD | The candidate may set a target date. The plan page then shows days left and a suggested daily session of at most 10 queue items and one Interviewer-mode case. | None required. |
| REQ-129 | SHOULD | The plan page shows the share of Interviewer-mode attempts with a pressure event and no skipped stage, once there are at least 5 such attempts. | None required. |

## 11. State, resume, export and import

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-135 | MUST | All state is kept in the browser's local storage under one key, `case-academy:v1`, as JSON with `schema: 1` and `updatedAt`. Nothing is sent to a server. | U `store.test`; E `offline.spec`. |
| REQ-136 | MUST | State is written after every candidate turn, every item of a sprint, every drill result and every part of the diagnostic. | U `store.test` counts writes on a scripted attempt. |
| REQ-137 | MUST | After a reload during an Interviewer-mode attempt, the app offers "Resume" and "Discard". Resume restores the turns, unlocked data, fired events, hints, plan and elapsed time. Time while the page was closed is not counted. The attempt resumes paused and the clock restarts on the candidate's action. | E flow 7: reload at 02:00 elapsed, wait, resume; elapsed reads 02:00; the next event in the plan still fires. |
| REQ-138 | MUST | When storage is unavailable or full, the app runs in memory, shows a visible notice that progress will not be kept, and loses no turn of the current attempt. | U `store.test` with a throwing storage object. |
| REQ-139 | MUST | Export downloads the whole state as one JSON file, `case-academy-export-YYYY-MM-DD.json`. The model key is never part of the state and never in the export. | U `export.test` plants a canary key in the settings and asserts it is absent from the export text. E flow 11. |
| REQ-140 | MUST | Import reads one JSON file, validates it against the state schema, shows the counts it holds (attempts, drills, sprints) and its `updatedAt`, and replaces the current state only after the candidate confirms. | E flow 11: export, clear, import, the attempt list is equal. |
| REQ-141 | MUST | Import rejects a file that is not JSON, has a missing or unknown `schema`, fails validation, or is larger than 5 megabytes. On rejection the current state is unchanged and the message names the reason. | U `import.test`, six cases; E flow 12. |
| REQ-142 | MUST | Imported text is rendered as text. No field of an imported file is ever inserted as markup. | U `import.test`: a turn containing `<img src=x onerror=...>` renders as literal text; E flow 12 asserts no dialog and no new element. |
| REQ-143 | MUST | Export then import gives a state deeply equal to the exported one. | P property over generated states. |
| REQ-144 | MUST | "Delete all data" removes the stored state after one confirmation. Note (GATE 3.8-B, DEV-045): the same confirmation also removes a remembered review key (`case-academy:review-key`), the review provider and model setting (`case-academy:review-settings`), and empties the key held in page memory. | E flow 12; U `key.test.ts`. |

## 12. Model review (optional, the visitor's own key)

### 12.1 Key handling and requests

Providers: Anthropic (`https://api.anthropic.com`) and Google Gemini (`https://generativelanguage.googleapis.com`). The model name for each is a setting with a default in `src/review/providers.ts`, not fixed by this spec.

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-150 | MUST | With no key entered, every feature in sections 5 to 11 works, and the review control shows a one-line reason instead of a button. | E flows 1 to 12 run with no key. |
| REQ-151 | MUST | The key is held in page memory only by default and is gone after a reload. It is written to local storage only when the candidate ticks "remember this key on this device", under a separate storage key, and is removed when the tick is cleared. | U `key.test`; E flow 13: reload without the tick, the field is empty and storage holds no key. |
| REQ-152 | MUST | Next to the key field the page states: where the key is kept, that requests go straight from the browser to the chosen provider, what is sent (the transcript, the item prompt, the rubric and the rule scores), and that the provider may charge for it. | U `key-notice.test` asserts the four statements render. |
| REQ-153 | MUST | A review sends requests only to the chosen provider's origin. The key appears only in the provider's authentication header, never in a URL, a log line, an error message or the stored state. | U `review-request.test` with a stubbed `fetch` and a canary key: one request, the right origin, canary only in the header; the canary is absent from console output and from thrown messages. |
| REQ-154 | MUST | The request holds the attempt transcript, the item's prompt, the rubric of section 4 and the rule scorecard. It never holds the item's worked key, other attempts or any stored state. | U `review-request.test` plants canaries in the worked key and in another attempt and asserts they are absent from the request body. |
| REQ-155 | MUST | A review starts only on the candidate's click, once per click. No review runs in the background or on load. | U `review-request.test` counts calls. |
| REQ-156 | MUST | A provider error, a timeout of 60 seconds, or a reply that fails validation shows a plain message with the HTTP status if any, leaves the rule scorecard untouched, and offers retry. | U `review-errors.test`: 401, 429, 500, timeout, malformed JSON, wrong shape. |

### 12.2 Review output

The model is asked for JSON only:

```
review {
  main_weakness: { dimension: <one of the nine ids>, t: integer, quote: string, why: string }
  comments: { <active dimension>: string }
  fixes: [string, string, string]
}
```

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-160 | MUST | The reply is parsed and validated against the shape above. `dimension` must be an active dimension of the attempt. `fixes` must be exactly three non-empty strings. A reply that fails is handled by REQ-156. | U `review-validate.test`, ten replies. |
| REQ-161 | MUST | The review is shown beside the rule scorecard under the heading "Model review (advice, not a score)", with the provider and model name. It never changes, hides or reorders a rule score. | U `review-view.test`; E flow 13 with a stubbed provider. |
| REQ-162 | MUST | Review text is rendered as text, never as markup. | U `review-view.test` with markup in every field. |
| REQ-163 | MUST | The review `quote` is shown as a quote only when it is a substring of a candidate turn; otherwise it is shown with the label "not found in the transcript". | U `review-view.test`. |
| REQ-164 | SHOULD | When the review's main weakness is a dimension the rules scored 4 or 5, the page shows a one-line note that the two disagree. | None required. |

### 12.3 Review eval

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-165 | MUST | `evals/review/` holds 10 cases. Each is a transcript with exactly one planted weakness, the dimension a good review must name, and why. | U `eval-schema.test` validates the ten files. |
| REQ-166 | MUST | `npm run eval:review` runs each case 3 times against the configured provider with the key from an environment variable, and writes every reply, every named dimension and a pass or fail per run to a dated JSON file. A case passes when at least 2 of its 3 runs name the planted dimension. All three runs are reported for every case. | X the runner; U `eval-runner.test` with a stubbed provider checks the arithmetic: 2 of 3 passes, 1 of 3 fails, an invalid reply counts as a failed run. |
| REQ-167 | MUST | The release baseline `docs/review-eval-baseline-YYYY-MM-DD.json` records model name, date, and all 30 runs. The release bar is at least 8 of 10 cases passed. A later run regresses when it passes 2 or more cases fewer than the baseline. | X; U `eval-runner.test` checks the comparison. |
| REQ-168 | MUST NOT | No test job in continuous integration calls a model or reads a key. | U `ci-config.test` reads the workflow files: no secret is referenced in the test job, and `eval:review` is not invoked. |

## 13. Content rules

Content lives in `content/` as JSON, one file per item, validated at build time and in tests. `content/SOURCES.md` lists every anchor.

### 13.1 Schema and counts

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-170 | MUST | Every content file validates against its schema in `content/schema/`. An invalid file fails the build and names the file and the field. | L `content-schema.test` over all files, plus one broken fixture per type. |
| REQ-171 | MUST | Version 1.0 ships at least: 8 cases, 8 estimations, 6 chart sets, 12 maths families across at least 6 groups, 24 drills covering each of the eight skills at least twice, 2 audio episodes and 1 diagnostic form. | L `content-counts.test`. |
| REQ-172 | MUST | A case has: id, title, family, prompt, objective, at least 3 clarification topics, at least 4 data items each with keywords, a worked key per stage, verified maths steps, a timing plan, and optional brainstorm, interrupt question, scripted questions and extensions. A case marked for the interviewer-led style has at least 4 scripted questions. | L `content-schema.test`. |
| REQ-173 | MUST | An estimation has: id, prompt, clarification topics, two depths each with an equation and steps, a reference value, a tolerance factor of at least 1.2, a second-method check and a named most-sensitive input. | L `content-schema.test`. |
| REQ-174 | MUST | Within one case, no keyword belongs to two data items, and no data keyword is also a clarification match term. The lint fails and names the case, the keyword and both places. | L `content-schema.test`; one fixture with a shared keyword must fail. |

### 13.2 Numbers

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-175 | MUST | Every derived number in a worked key, a depth, a verified maths step or an expected insight is declared as a formula over named inputs and an expected value. The lint recomputes each one and fails on a relative difference above the stated tolerance (default 0.001). | L `content-verify.test`; one fixture with a wrong product must fail. |
| REQ-176 | MUST | The two depths of one estimation agree: their results are within the item's tolerance factor of each other and of the reference value. | L `content-verify.test`; one fixture that disagrees must fail. |
| REQ-177 | MUST NOT | A data item never hands over a computed answer. Its text contains only input figures. The lint fails when any figure in a data item's text equals, within 0.5%, the expected value of a verified maths step or of the final answer of that case. | L `content-no-answers.test`; one fixture with a leaked result must fail. |
| REQ-178 | MUST | Every real-world figure in the content carries an anchor id. Each anchor in `content/SOURCES.md` has: value, unit, year, source name, URL, the sentence or table cell quoted from the source, access date, and confidence. A figure with no source is marked `assumption` in the content and shown to the candidate as an assumption. | L `content-sources.test`: every anchor id resolves; every anchor has all eight fields; every unanchored figure in a prompt or key is marked. |
| REQ-179 | MUST | An anchor used as an input to an estimation's tree is not also used as the check on that estimation's answer. | L `content-sources.test`; one fixture that reuses an anchor must fail. |
| REQ-180 | SHOULD | The build warns when an anchor's access date is more than 12 months old. | None required. |
| REQ-181 | SHOULD | A weekly scheduled job checks that every anchor URL still answers. It reports and does not fail the pull-request checks. | None required. |

### 13.3 Originality and language

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-185 | MUST | All content is original to this repository. No item is transcribed or adapted from a casebook, a course, a video or a firm's material. Each content file carries `origin: "original"`; any other value fails the lint. | L `content-origin.test`. |
| REQ-186 | MUST NOT | No content string, code string or documentation file contains a name on `content/banned-names.txt`: the names of consulting firms, their products and trademarks, published casebooks, and real people. Interviewer styles and audio hosts are invented characters or have no name. | L `banned-names.test` over `content/`, `src/` and `docs/`; one fixture with a banned name must fail. |
| REQ-187 | MUST | User-facing text follows the style rules: British spelling from the word list in `content/style.json`; no em dash character; every abbreviation in the glossary is written out at its first use in each item; no praise or motivational phrase (the list of REQ-093). | L `style-lint.test`; four fixtures, one per rule, must fail. |
| REQ-188 | MUST | Every fix and every drill instruction is an imperative sentence that says what to do or say. | L `style-lint.test` checks that each fix starts with a verb from the allowed list in `content/style.json`. |
| REQ-189 | MUST | The repository contains none of the private source apps, their data or their transcripts. Golden transcripts and eval cases are written for this repository on synthetic scenarios. | The privacy scrubber in every session (STANDARD R5); L `banned-names.test`. |

## 14. Accessibility, platform and quality

| Id | Level | Requirement | Proof |
| --- | --- | --- | --- |
| REQ-195 | MUST | Every flow can be completed with the keyboard alone. Focus is always visible, moves to the new heading on a route change, and moves to the next question in a sprint. | E `keyboard.spec` runs flows 1, 5, 8 and 9 with keyboard events only. |
| REQ-196 | MUST | axe reports zero serious and zero critical issues on every route and on the scorecard, in light and dark modes. | E `axe.spec`. |
| REQ-197 | MUST | Clocks are not announced every second. A polite live region announces: one minute left, time up, each interviewer line, and each sprint verdict. | U `announce.test` with an injected time source counts announcements over a full clock. |
| REQ-198 | MUST | Dictation is offered only where the browser speech recognition interface exists. Where it does not, the typed field is the only input and no broken control shows. Dictated text lands in the same editable field as typed text. | E `dictation.spec` with a mock recogniser present and absent. |
| REQ-199 | MUST | The app respects the reduced-motion setting: no animation other than the clock digits. | E `motion.spec` with the setting emulated. |
| REQ-200 | MUST | Lighthouse scores at least 90 for performance and 100 for accessibility on every route, taken as the median of three runs. | Lighthouse in continuous integration, three runs, median asserted; U `ci-config.test` reads the job and its two thresholds. |
| REQ-201 | MUST | The built JavaScript is at most 250 kilobytes after gzip compression. | `size-limit` in continuous integration; U `ci-config.test` reads the job and its limit. |
| REQ-202 | MUST | The scorer, the maths module and the scheduler import nothing from the interface layer and nothing that touches the document, storage, time or network. | U `boundaries.test` walks the import graph of `src/scorer`, `src/maths` and `src/engine`. |
| REQ-203 | MUST | Mutation testing with Stryker on `src/scorer` and `src/maths` scores at least 70%. | Weekly job and release check; U `ci-config.test` reads the Stryker configuration, its two target folders and its 70% break threshold. |
| REQ-204 | MUST | Continuous integration runs on the two newest long-term releases of Node (22 and 24 at adoption) and meets the build standard: pinned actions, read-only permissions, 10-minute timeout, a weekly scheduled run while the build is current and none after release, no secrets in the test job, and the trace of section 2 as a step of the test job. | U `ci-config.test` reads the workflow files. |
| REQ-205 | MUST | The README carries the limits of section 1.2, the disclosure line, the statement that dictation is tested against a mock, and the hold-out result with its "seen" or "unseen" status. | U `readme.test` checks for the four items. |
| REQ-206 | SHOULD | Visual snapshot tests cover the scorecard, the rubric page and the skill map. | None required. |

### 14.1 End-to-end flows

| Flow | Session | What it covers |
| --- | --- | --- |
| 1 | 3.4 | Practice case start to scorecard, one stage left empty |
| 2 | 3.4 | Estimation at both depths, range verdict, reference hidden until submission |
| 3 | 3.4 | Chart set with tick scoring and the data table |
| 4 | 3.4 | Audio episode with and without speech synthesis |
| 5 | 3.5 | Timed case, Standard style: clarification, data on request, vague request, scorecard |
| 6 | 3.5 | Seeded pressure events and recoveries; interviewer-led variant |
| 7 | 3.5 | Reload mid-case, resume, then timer overrun |
| 8 | 3.5 | Maths sprint with a timeout item |
| 9 | 3.6 | Diagnostic to skill map |
| 10 | 3.6 | Spaced drills: due order under an injected time source |
| 11 | 3.6 | Export, clear, import round trip |
| 12 | 3.6 | Rejected import, hostile import text, delete all data |
| 13 | 3.8 | Model review with a stubbed provider: key in memory, review shown, error path |

## 15. Traceability

### 15.1 Scope bullets in BUILD.md

| Scope bullet | MUST requirements |
| --- | --- |
| Practice: cases | REQ-010, 011, 012, 013 |
| Practice: estimations | REQ-014, 015, 016 |
| Practice: chart reading | REQ-017 |
| Practice: audio episodes | REQ-018 |
| Interviewer mode: timed stepper | REQ-020, 022, 023, 024, 025, 026 |
| Interviewer mode: data on request | REQ-030, 031, 032, 033, 034, 038 |
| Interviewer mode: pressure events | REQ-040 to 048, 049 |
| Interviewer mode: maths sprint | REQ-110 to 117 |
| Sprint plan: diagnostic | REQ-120, 121 |
| Sprint plan: skill map | REQ-122, 123 |
| Sprint plan: spaced drills | REQ-124, 125, 126, 127 |
| Optional model review on the visitor's own Claude or Gemini key | REQ-150, 155, 160, 161 |
| Key held in the browser only | REQ-151, 152, 153, 154 |
| Session export and import as JSON | REQ-139, 140, 141, 142, 143 |
| All content original | REQ-185, 189 |
| Every anchor figure cited in content/SOURCES.md | REQ-178, 179 |
| No firm-specific or interviewer content | REQ-186 |
| Public rubric page: scoring is inspectable | REQ-002, 090, 094 |
| Keyboard-only operation | REQ-195 |
| Dictation with typed fallback | REQ-198 |

Every scope bullet maps to at least one MUST.

### 15.2 Rubric bands

Every score of every dimension has a rule row with a stated condition. Every dimension has numeric boundaries with paired boundary cases named in REQ-065 to REQ-073. `tests/spec.test.ts` checks this section against the rule tables of section 8.4 on every run.

| Dimension | Rules | Requirement | Numeric boundaries tested in pairs |
| --- | --- | --- | --- |
| Ask | ASK-1 to 5 | REQ-065 | topics 1 and 2; 60 s and 61 s |
| Build | BLD-1 to 5 | REQ-066 | extras 1 and 2; 90 s and 91 s |
| Drive | DRV-1 to 5 | REQ-067 | P against V; P against twice V |
| Compute | CMP-1 to 5 | REQ-068 | 10.0% and 10.1% error; units 80% and 60%; errors 1 and 2; computing turns 1 and 2; figures read back and one new figure |
| Check | CHK-1 to 5 | REQ-069 | prompted and unprompted; with and without a figure |
| Insight | INS-1 to 5 | REQ-070 | data items 1 and 2 |
| Create | CRE-1 to 5 | REQ-071 | ideas 2/3, 3/4, 5/6, 6/7 |
| Conclude | CON-1 to 5 | REQ-072 | figures 0/1, 1/2; 150 and 151 words; 60 s and 61 s; reason with and without a figure |
| Presence | PRE-1 to 5 | REQ-073 | fillers 2.0/2.1, 4.0/4.1, 8.0/8.1; W 90/91; K 1/2; gap 120 s/121 s |

### 15.3 Test plan rows in BUILD.md

| Test plan row | Requirements | Count in this spec |
| --- | --- | --- |
| Scorer calibration, 30 transcripts | REQ-100 to 104 | 20 tuning (every cell in band), 10 hold-out (three thresholds) |
| Maths, 6 properties | REQ-111 to 116 | M1 to M6, plus M7 for estimation range |
| Content lint | REQ-170 to 179, 185 to 188 | all content |
| End to end, 12 flows | Section 14.1 | 12 flows, plus flow 13 for the model review |
| Accessibility and performance | REQ-195 to 200 | every route |
| Model review eval, 10 cases, 3 runs each | REQ-165 to 167 | 10 cases, 30 runs |
| Mutation at least 70% | REQ-203 | scorer and maths |

## 16. Evidence and open points

### 16.1 Read on 15 Nov 2026

The three private source apps in full outline, and in detail: the rubric data, the three calibration transcripts, one scorer prompt, the scorer validity report, the probe rules, the reviewer rulings, the engine code (signal heuristics, stage tally, seeded scheduler, keyword unlock, code scorer, caps), the spaced-drill and skill-level code, and the sprint timing and tolerance code.

What this draft carries from them, as rules rather than as a version number:

| Carried rule | Where |
| --- | --- |
| A 5 needs every element of the descriptor | The 5 rows of section 8.4 |
| A skipped stage scores 1 | Cap C1 |
| The unreasoned-figure cap applies to estimations only | Cap C2, REQ-081 |
| A conclusion with no figure scores at most 3; extension answers do not count | Cap C3, REQ-082 |
| Hints lower the ceiling of their stage | Cap C4 |
| The interviewer leading does not lower Drive; an event is scored on its recovery | Section 8.5 non-caps, REQ-086 |
| Data items give inputs, never computed answers | REQ-177 |
| An anchor is an input or a check, not both; depths of one estimation agree | REQ-179, REQ-176 |
| A band moved onto the scorer's own score is a band correction, not a better scorer | Section 8.7, process rule 3 |
| Bands and scorer come from different authors; a hold-out set exists | Section 8.7, process rules 1, 2 and 4 |

### 16.2 Traced by hand, not by code

The three private calibration transcripts were read against the rule tables for Ask, Build, Check, Conclude and Presence. The weak one lands at 1 or 2 on each, the competent one at 3, the strong one at 4 or 5, each inside the band the private project settled on. Compute, Drive, Insight and Create were not traced. This is a reading by the author of the rules. It is not a test.

### 16.3 NOT VERIFIED

| Id | Open point | How it closes |
| --- | --- | --- |
| N1 | No rule in section 8.4 has been run by code. The † thresholds are first guesses. | Session 3.3 on the tuning set |
| N2 | Signal detectors based on phrase lists will miss paraphrase and can be gamed (LIM-1). The size of the effect is unknown. | Hold-out result in REQ-102; the review session probes it |
| N3 | The idea-counting rule for Create is fragile on dictated text without punctuation. | REQ-071's ten cases; if it fails on plain dictated lists, score Create from a one-idea-per-line field instead and log the deviation |
| N4 | Whether both providers accept a direct request from a browser page, and which headers they need. From memory, Anthropic requires an explicit opt-in header for browser requests. Not checked against current documentation. | Session 3.8 reads the provider documentation before writing `providers.ts` |
| N5 | A `meta` content security policy cannot set every directive a response header can. GitHub Pages does not allow custom headers. | Session 3.9d confirmed it: `e2e/csp.spec.ts` shows Chrome blocks a string timer, an injected inline script and a request to another origin on the built page. The directives a `meta` element cannot carry (`frame-ancestors`, `report-uri`, `sandbox`) are not set, and no test claims them |
| N6 | Browser speech synthesis voices differ by device; quality of audio episodes is untested. | Manual check on two browsers before release, recorded in the BUILD-LOG |
| N7 | The Lighthouse floor has not been tried with this stack. The scaffold bundle is 5.0 kilobytes after gzip against a 250 kilobyte budget (section 16.4 note), but the app is not built yet. | REQ-200 and REQ-201 in continuous integration from session 3.4 |
| N8 | Names in `content/banned-names.txt` are a public list written for this repository. It is a different file from the private denylist and catches less. | The scrubber stays the control for private terms |
| N9 | REQ-167: the review eval has never run on a real model. No baseline file is committed and the release bar of 8 of 10 is unmeasured. The runner is tested on arithmetic and canned answers only. | Owner ruling, GATE 3.8-C (DEV-039): v1.0 releases with this NOT VERIFIED, and the README says so. Closed by an owner run |

### 16.4 Changes made on adoption (17 Dec 2026, session 3.2)

The draft was reconciled with `STANDARD.md`, with the repository as scaffolded in session 3.1, and with findings F1 to F12 of the evaluation design draft (written by the same author as the draft, after writing the 30 golden transcripts against it). The bands in that draft were written against the draft rules. Session 3.3 checks them against the rules below, and any band changed is logged as section 8.7, process rule 3, requires.

| Change | Where | Source |
| --- | --- | --- |
| Draft status block and session notes removed | Head, former section 17 | Draft instructions |
| Trace pending list until release; jobs in continuous integration traced through their configuration test | Section 2 | `STANDARD.md` R1 asks for a trace that fails on an untested MUST; with no code yet, every MUST is untested |
| Brainstorm question waits for the candidate's reply to the second data item | REQ-036 | F9 |
| Fixed line for a request that matches no data item; such a request is neither precise nor vague | REQ-038, `request_precise` | F8 |
| `next_step` counts only when not prompted by an interviewer question | Section 8.2 | F3 |
| Figures read back from the case are not Compute evidence ("new figure") | Sections 8.2, 8.3, Compute | F4 |
| Build is judged against the first Compute evidence, not the first turn with two figures | BLD-2, BLD-3 | Follows from F4 |
| Context-dependent signal examples carry their interviewer turn and item | REQ-055 | Follows from F3, F8 |
| A practice stage's evidence comes only from its own answer | Section 8.3 | Needed for REQ-080 as written |
| CMP-4 needs a finished computation | Compute | F7 |
| A data turn is any turn before the next request or data item | Insight | F10 |
| A Conclude reason needs a figure or "because", "since" or "reasons:" | Conclude | F2 |
| Recovery after a skipped final ask is exempt from the 40-word limit | PRE-5 | F5 |
| Long silence (over 120 seconds) limits Presence to 2; PRE-4 now requires PRE-3 | Presence | F6 |
| New cap C8: a final estimate more than three tolerance factors off caps Compute and Conclude at 3 | Section 8.5, REQ-084 | F11 |
| Band width worded as one score or two adjacent scores | Section 3, REQ-100 | Evaluation design draft, section 2 |
| Guard caps C1, C3 and C6: coverage is "condition met", not "score changed" | REQ-103 | F1 |
| Content lint fails on a keyword shared by two data items, or by a data item and a clarification topic | REQ-174 | F12 |
| Node 22 and 24; weekly run only while the build is current; trace step in the test job | REQ-204 | `STANDARD.md` CI section; closes DEV-001 |

Note on N7: on 17 Dec 2026 the scaffold of session 3.1 built to one JavaScript file of 11.65 kilobytes, 5.0 kilobytes after gzip (Vite 8.4, Preact 11.3, Node 24.18).
