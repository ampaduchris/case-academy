# Model review eval

Spec section 12.3. Ten cases, each a strong golden transcript with one planted weakness. A run passes when the review's `main_weakness.dimension` is the planted dimension. A case passes at 2 of its 3 runs. The release bar is 8 of 10 cases.

Real review quality is NOT VERIFIED. No model has been called for this eval (owner decision, 25 Nov 2026: no paid model calls). The runner is tested on hand-written canned answers only, and no baseline is committed.

## The cases

Each case file `R##.json` holds the attempt the review receives, the base transcript it was made from, the edits that turn the base into the case, the planted dimension, why it is the weakness, and what a good review says. A test re-applies the edits to the base and checks that nothing else differs (`tests/eval-schema.test.ts`).

| Case | Base | Planted | The change | Rules |
| --- | --- | --- | --- | --- |
| R01 | T01 | ask | No clarifying turn | catch |
| R02 | T01 | build | The words of a structure with no structure in them | miss |
| R03 | T01 | compute | One product wrong, never corrected | miss |
| R04 | T01 | check | No check | catch |
| R05 | T01 | conclude | A recap of steps in place of an answer | catch |
| R06 | T07 | drive | Waits to be led; vague requests | catch |
| R07 | T07 | insight | Reads the data back behind "that means" | miss |
| R08 | T07 | create | Three ideas, no groups, no reasons | catch |
| R09 | T07 | presence | One long rambling turn; no check-ins | catch |
| R10 | T07 | conclude | A vague close in the words of a good one | miss |

"Rules" says what the rule scorecard shows. The review request carries that scorecard (spec REQ-154).

- **catch**: the rules score the planted dimension strictly lowest. A review can find the weakness by reading the scorecard.
- **miss**: the rules give the planted dimension the top score on the card. Only a review that reads the transcript finds the weakness. These are the cases where a review adds something the rules cannot (spec LIM-1, LIM-3).

On every case, no other dimension scores more than one point below its base. Two cases move a second dimension by one point, because the rubric ties the two together: R06 (Insight, rule INS-5 asks for a next step in a data turn) and R09 (Build, rule BLD-5 asks for a check-in after the structure).

## Controls

Two reviewers that never read the transcript must stay below the release bar. If they did not, a pass would say nothing about the review.

| Reviewer | Best result over the ten cases |
| --- | --- |
| Names the lowest rule score, under any tie-break order | 7 of 10 |
| Always names the same dimension | 2 of 10 (Conclude) |

With the cases as drafted, the first reviewer passed 10 of 10. Four cases were rewritten so that the rules miss the weakness (see "Changes from the draft"). The tests check both controls on every run.

## Canned answers

`canned.json` holds 30 hand-written stand-ins for model replies, three per case. They are not model output. Each run tests one behaviour of the runner and its label says which: a valid reply, a wrong dimension, an inactive dimension, two fixes in place of three, malformed JSON, a reply wrapped in a code fence, a provider error, a quote that is not in the transcript. `expected` gives the outcome by design: 8 of 10 cases pass. R03 fails: two of its three canned reviews name Check, the trap the case warns about. R09 fails: two name Build, the confusion the draft predicted.

## Changes from the draft

Adopted from the frontload draft (Fable 5.2, 15 Nov 2026), part B. Each case was scored by the rule scorer while it was written. These changes were made on adoption, by session 3.8 (Opus 5.5):

1. R02, R03, R07, R10 now plant a weakness the rules miss. The planted dimension and the kind of weakness stay; the surface changes. R02 says "equation", "my hypothesis" and "I would start with" with nothing behind them, in place of going straight to the numbers. R03 writes the wrong product without "times", so the rules cannot test it. R07 puts "that means" and "compared with" before a reading-back. R10 closes with "my recommendation", two figures from the prompt, an empty risk and an empty next step. Reason: with the draft's cases, naming the lowest rule score passed 10 of 10.
2. R03: the answer is 120,000, not 125,000, so that it follows from the wrong total of 118,000 and the check of 120,000. The risk sentence keeps its figure. It is correct arithmetic on its own, and dropping it would have weakened Conclude.
3. R04: the answer is 128,000, not 125,000, so that it follows from the one tree. The candidate checks in at the end of the 110-second turn and the interviewer's "Yes." moves to 165 seconds. Without this, deleting the check turn also deleted one of two check-ins, and Presence fell from 5 to 3.
4. R02 keeps the check-in "Does that approach work?" and the interviewer's "Go ahead." for the same reason.
5. R06: the inserted turns are at 92, 94, 95 and 96 seconds. The draft's times collided with the data turn at 98 seconds.
6. R07 keeps "Next," on both requests and an interim summary with no implication, so that Drive is unchanged. The draft dropped both, and Drive fell from 5 to 4.
7. R09: the rambling turn says "what I would look at ... is a few areas" and "I would start with", so the structure is still found. In the draft wording the structure was not found, and Build fell from 5 to 2 and Compute from 5 to 4.
