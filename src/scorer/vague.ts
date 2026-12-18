// REQ-032 (GATE 3.9-B): a request is vague when it asks for data, information, numbers or figures
// and, once the request frame, the vague noun and function words are removed, no content word is left.
const VAGUE_NOUN = new Set(["data", "information", "numbers", "figures", "number", "figure", "info"]);
const FRAME = new Set([
  "can", "could", "may", "might", "would", "will", "do", "does", "did", "have", "has", "had", "i", "we", "you", "me", "us", "my", "our", "your",
  "see", "get", "give", "share", "show", "look", "know", "ask", "tell", "like", "want", "need", "please", "what", "how", "any", "some", "more",
  "other", "further", "additional", "available", "there", "is", "are", "be", "the", "a", "an", "of", "on", "for", "about", "with", "to", "at", "in",
  "from", "it", "that", "this", "and", "or", "all", "just", "also", "so", "well", "ok", "okay", "yes", "sorry", "much", "many",
]);

export function isVagueRequest(say: string): boolean {
  const words = say.toLowerCase().match(/[a-z0-9£$€%'.]+/g)?.map((w) => w.replace(/^[.']+|[.']+$/g, "")).filter(Boolean) ?? [];
  if (!words.some((w) => VAGUE_NOUN.has(w))) return false;
  return words.every((w) => VAGUE_NOUN.has(w) || FRAME.has(w));
}
