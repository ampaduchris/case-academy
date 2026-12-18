// What the scorer does not claim (spec 1.2). Normative data: rendered on #/rubric.
export const LIMITS: { id: string; limit: string; meaning: string }[] = [
  { id: "LIM-1", limit: "Rules read words, not meaning", meaning: "The scorer matches phrases, counts and timings. A candidate who says the right thing in unusual words can be scored low. A candidate who says \"my hypothesis is\" before nonsense can be scored high." },
  { id: "LIM-2", limit: "Not a prediction", meaning: "A score is a count of observable behaviours. It does not predict the outcome of a real interview." },
  { id: "LIM-3", limit: "Correctness of ideas", meaning: "The scorer checks arithmetic that is spoken as an equation and figures that map to a verified step. It does not judge whether a structure is the right one for the case or whether an idea is good." },
  { id: "LIM-4", limit: "Non-obvious ideas", meaning: "The Create descriptor at 5 asks for one non-obvious idea. The rules do not assess this element (section 8.4, Create)." },
  { id: "LIM-5", limit: "Typed answers", meaning: "Filler words and pace are measured only from dictated turns. A typed attempt is scored on Presence from turn length, check-ins and recoveries only, and the scorecard says so." },
  { id: "LIM-6", limit: "Dictation", meaning: "Dictation uses the browser speech interface, which is absent in some browsers and in headless test browsers. It is tested against a mock. Transcription errors are the candidate's to correct before a turn is sent." },
  { id: "LIM-7", limit: "Model review", meaning: "The optional model review is advice from a model. It never changes a rule score. Its quality is measured only by the evaluation of section 12.3, on one named model, on the date of the baseline." },
  { id: "LIM-8", limit: "Calibration size", meaning: "The scorer is tuned on 20 transcripts and checked on 10 it was not tuned on. All 30 were written by a model. This is a small set with one family of author." },
];
