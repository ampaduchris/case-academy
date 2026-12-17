// Normative lexicon (spec 8.2). Versioned, rendered on #/rubric, and each change is a CHANGELOG line.
// Patterns run on lower-case text with spoken fillers removed and straight apostrophes.
export const LEXICON_VERSION = "1.1.0";

const NUMBER_WORDS = "once|twice|two|three|four|five|six|seven|eight|nine|ten|half|double|triple|several|many|some";

export const LEXICON = {
  restated: [
    /\b(?:let me|to|i will|i'll) restate\b/,
    /\bif i (?:understand|am understanding|'m understanding|understood)\b/,
    /\bso (?:we are|we're) (?:trying|deciding|looking|being asked|asked|sizing|estimating|working)\b/,
    /\bso we (?:need|want) to\b/,
    /\bso the question is\b/,
  ],
  announceQuestions: /\b(?:two|three|a few|a couple of)\s+(?:quick\s+|clarifying\s+|short\s+)?questions?\b/,
  structure: [
    /\b(?:equation|formula)\b/,
    /\b(?:i|we) (?:would|will|can|could|'d|'ll) (?:look at|split|break|divide|segment|structure|decide|approach|size|consider|think about|use|take)\b[^.?!]{0,60}\b(?:three|two|four|parts|areas|buckets|drivers|ways|groups|components|branches|factors|categories|methods)\b/,
    /\b(?:i would|i will|i'd|i'll|let me|we can|we could)\s+(?:look at|consider|review|examine)\s+(?:the\s+)?[^.?!]+?\s+and\s+(?:the\s+)?[^.?!]+/,
    /\b(?:split|break|divide|segment)\b[^.?!]{0,60}\b(?:into|three ways|two ways|four ways|from)\b/,
    /\b(?:second|another|two) (?:method|approach)s?\b/,
  ],
  /** "a times b" with no digits: names the equation. The words before and after must not be number words. */
  structureTimes: new RegExp(`(?<![\\p{L}-])([\\p{L}][\\p{L}-]*),?\\s+(?:times|multiplied by)\\s*,?\\s*(?:the\\s+|how\\s+|each\\s+|by\\s+)?([\\p{L}][\\p{L}-]*)`, "gu"),
  /** "multiply a by b", "divide a by b": names the equation with the verb. No digits before "by"; the word after must not be a number word or a pronoun. */
  structureVerb: new RegExp(`\\b(?:multiply|multiplying|divide|dividing)\\b([^.?!]{0,40}?)\\bby\\s+(?:the\\s+|each\\s+|how\\s+|an?\\s+)?([\\p{L}][\\p{L}-]*)`, "gu"),
  pronouns: /^(?:it|itself|them|themselves|that|this|those|these)$/,
  numberWords: new RegExp(`^(?:${NUMBER_WORDS})$`),
  checkIn: /\b(?:does|do|is|would|will|shall|should|can|could)\b[^?]{0,60}\b(?:approach|works?|sounds?|makes? sense|enough|logic|cover|hold|go on|proceed|fine|okay|ok|right)\b[^?]{0,60}\?/,
  hypothesis: [/\bmy hypothesis\b/, /\bhypothesis (?:is|would be|here)\b/, /\bi (?:would )?(?:expect|suspect)\b/, /\bi (?:hypothesi[sz]e|would guess|am guessing)\b/],
  startMove: /\b(?:i would|i will|i'll|i'd|let me|let's|we should|i can) (?:start|begin) (?:with|by|from|on)\b/,
  requestFrame: /\b(?:can i|could i|may i|do we|what|how)\b/,
  vagueNoun: /\b(?:data|information|numbers|figures)\b/,
  reason: /\b(?:because|since|given that|assuming)\b/,
  op: "(?:times|multiplied by|divided by|over|plus|minus|[x×÷+/−]|\\s-\\s)",
  methodFirst: /\bmethod\b|\bi (?:size|calculate|compute|work out|estimate)\b|\b(?:calculate|compute|multiply|divide)\b|\bequation\b|\bformula\b|\btimes\b|\bplus\b|\bminus\b/,
  roundingBias: [/\b(?:rounded?|rounding)\b[^.?!]{0,30}\b(?:down|up)\b/, /\bslightly (?:low|high)\b/, /\bto offset\b/, /\bon the (?:low|high) side\b/],
  sanityCheck: /\b(?:reasonable|plausible|sanity|as a check|makes? sense(?! of)|sounds? (?:right|reasonable|plausible)|seems? (?:right|reasonable|plausible)|looks? (?:right|reasonable|plausible)|checks? out)\b/,
  secondMethod: [
    /\b(?:second method|another way|other way|supply side|demand side|supply-side|demand-side|from the other side|cross[- ]?check|triangulat\w*|published|benchmark|outside figure)\b/,
    /\bindustry (?:figure|average|data|benchmark)s?\b/,
    /\bnational average\b/,
  ],
  gap: [
    /\bwithin (?:about |roughly |around |approximately )?\d[\d.,]*\s?(?:%|percent|per cent|x\b|times)/,
    /\bof each other\b[^.?!]*\d|\d[^.?!]*\bof each other\b/,
    /\b(?:differ(?:s|ence)? (?:of|by)|gap (?:of|is|between)|apart by|range of|sits in a range|ranging from)\b[^.?!]*\d/,
  ],
  sensitivity: [
    /\bmost sensitive\b/,
    /\bsensitive to\b/,
    /\bsensitivity\b/,
    /\bmoves? the (?:answer|total|result) (?:most|the most)\b/,
    /\bbiggest (?:driver|swing)\b/,
    /\bif\b[^.?!]{0,80}\b(?:instead of|rather than)\b/,
    /\b(?:at|with) [£$€]?\d[\d.,]*%?(?: \w+)? (?:instead of|rather than)\b/,
  ],
  soWhat: [/\b(?:that|this|which|it) (?:means|implies|suggests|points to)\b/, /\b(?:which|that|this) (?:mean|imply)\b/, /\bimplies\b/, /\bimplication\b/, /\bso (?:we|the firm|the client|they) should\b/, /\bso the (?:fix|answer|question|problem|decision) is\b/, /\bpoints to\b/],
  nextStep: [
    /\bnext\b(?! steps?\b)[,:]?\s+(?:i|we|let|could|can|what|how|do|is|why|the|check|look|turn)\b/,
    /\bthen i (?:would|will|'d|'ll)\b/,
    /\bi would (?:now|then|next)\b/,
    /\blet me (?:now|next|turn)\b/,
    /\bnow (?:i need|i would|let me|could i|can i)\b/,
  ],
  interim: /\bso far\b|\bwhere we are\b|\bto summari[sz]e\b|\bin summary\b|\bwhat we know\b|\bputting (?:this|it) together\b/,
  recommendation: [
    /\bmy (?:final )?(?:recommendation|answer|conclusion)\b/,
    /\bi (?:would )?recommend\b/,
    /\bi would go with[\s,]*(?:about |around |roughly |approximately )?[\s,]*(?:[£$€]?\d|to\b|opening\b|the answer)/,
    /\bthe answer is\b[\s,]*(?:about |around )?[£$€]?\d/,
  ],
  risk: [/\b(?:main |key |biggest |one |the )?risks? (?:is|are|here|would be)\b/, /\brisks?:/, /\bwould change (?:if|the answer)\b/, /\bunless\b/, /\bcaveats?\b/, /\bthe downside\b/, /\bdepends on\b/],
  nextSteps: /\bnext steps?\b/,
  errorRecovery: /\bcorrection\b|\blet me correct\b|\bcorrect that\b|\bi (?:misspoke|mis-spoke|made a mistake|got that wrong)\b|\bthat (?:was|is) wrong\b|\bscratch that\b|\blet me redo\b|\bi meant\b/,
  benchmark: /\bcompared with\b|\bagainst the target\b|\bindustry\b/,
  askedForRecommendation: /\b(?:recommend\w*|conclude|conclusion|your answer|what would you do|should (?:they|the client|we)|is it worth it)\b/,
  groupIntro: /\b(?:two|three|four|2|3|4)\s+(?:groups|areas|categories|buckets|themes|ways)\b/,
  ordinal: /(?:^|[\s;.,:])(?:first(?:ly)?|second(?:ly)?|third(?:ly)?|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\b[,:]?/gi,
  reasonCue: /\b(?:because|since|so that|which would)\b/,
  groupSide: /^(?:on the [\w\s-]{1,25} side|in terms of [\w\s-]{1,25}|for the [\w\s-]{1,25})$/,
} as const;

/** Tuning parameters marked † in spec 8.4. Changes are numbered entries in docs/DEVIATIONS.md. */
export const PARAMS = {
  /** BLD-4: extras required. */
  buildExtras: 2,
  /** CMP-4: share of computing turns with units. */
  unitsShare: 0.8,
  /** CRE-5: reasons required are I minus this. */
  createReasonSlack: 1,
  /** PRE: seconds of silence that count as long. */
  longSilenceS: 120,
  /** PRE-5, PRE-4, PRE-3: fillers per 100 dictated words. */
  fillersPre5: 2,
  fillersPre4: 4,
  fillersPre2: 8,
  /** PRE-4: median words per candidate turn. */
  medianWords: 90,
  /** PRE-5: words in a recovery turn. */
  recoveryWords: 40,
} as const;
