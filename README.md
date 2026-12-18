# case-academy

Interviewer-led case interview practice with inspectable rubric scoring, maths sprints and a sprint planner. Every score shows the words that produced it.

Status: released, dependencies reviewed monthly.

## Demo

A 60-second recording of the app, made with Playwright by `scripts/record-demo.mjs`: [docs/demo/demo.webm](docs/demo/demo.webm). It shows a timed interview turn, the rubric, the sprint plan, the sources and the settings page. The recording was not frame-checked by the agent; the owner watches it before merging.

Live page: https://ampaduchris.github.io/case-academy/ (after the owner enables GitHub Pages).

## Install

You need Node 22 or later.

```bash
npm ci
npm run dev
```

Open the address Vite prints. For a static build, run `npm run build` and serve the `dist/` folder. The app has no server code. It runs in the browser and keeps its data in the browser.

## Usage

The app has six pages, addressed by URL fragment:

- `#/practice`: cases, estimations, chart reading and audio episodes.
- `#/interview`: a timed interviewer-led case with data on request, pressure events and a maths sprint.
- `#/plan`: a diagnostic, a skill map and spaced drills.
- `#/rubric`: every scoring rule, from the same data files the scorer reads.
- `#/sources`: where each anchor figure in the content comes from.
- `#/settings`: export and import your data as JSON, delete it, and set the optional model review.

The model review is optional. It uses your own Claude or Gemini key, held in the browser only. It is advice from a model and never changes a rule score.

## Verify it yourself

Run these three commands after `npm ci`. Continuous integration runs each of them on every pull request.

```bash
npm test
npm run trace
npm run build
```

- `npm test` runs the unit and property tests, including the scorer calibration suites and the hold-out check below.
- `npm run trace` prints the requirement matrix and fails when a MUST requirement of [docs/spec.md](docs/spec.md) has no test.
- `npm run build` type-checks, lints the content and builds the static page.

The browser tests (`npm run e2e`) and the accessibility checks run in continuous integration too.

## Limits

The specification is [docs/spec.md](docs/spec.md). It is the sole authority for behaviour. These limits are copied from its section 1.2.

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

Dictation is tested against a mock of the browser speech interface. It has not been tested with a real microphone in CI.

The real-model review baseline was not run. No paid model runs were made for this repository, so REQ-167 is NOT VERIFIED: the quality of the model review, the release bar of 8 of 10 cases on a real model and the baseline file are unmeasured. The eval runner and its comparison logic are tested on arithmetic and on canned answers only (DEV-039 in [docs/DEVIATIONS.md](docs/DEVIATIONS.md)).

## Calibration status

The hold-out set was run three times in session 3.3, and the result is **seen**: two scorer changes were made from failing cells. After the first run, cap C8 no longer takes a trailing percentage as the estimate (DEV-014). After the second, an independent review on Opus 5.5 found that the `structure` signal missed an equation named with a verb, "multiply a by b" (DEV-015); the band was right and is unchanged. The first run had 90.4% of 73 cells in band, a mean signed error of -0.110 and a largest miss of 2. The second had 93.2% in band, a mean signed error of -0.082 and a largest miss of 2. The third, which is the committed result, has 69 of 73 cells in band (94.5%), a mean signed error of -0.055 and a largest miss of 1, which meets REQ-102. Because the set was seen, these figures overstate how the scorer does on new transcripts. The tuning set passes in full. The figures are in `docs/calibration-baseline-2026-12-17.json`, and `npm test` regenerates them and fails if they differ.

## Authorship

Built by directing Claude Code. No hand-written code. Every pull request was opened by the agent and approved and merged by me. Model and effort for every session are recorded in [docs/BUILD-LOG.md](docs/BUILD-LOG.md).

The code here was generated by Claude Code under my direction. I wrote the requirements and approved each change. The law on copyright in machine-generated code is unsettled. I license whatever rights I hold under the licence in this repository.
