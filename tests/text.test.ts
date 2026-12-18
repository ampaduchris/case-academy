import { describe, expect, it } from "vitest";
import { extractFigures } from "../src/scorer/figures";
import { clean, countFillers, matchesTerm, normalise, sentences, wordCount } from "../src/scorer/text";

describe("scorer text helpers", () => {
  it("[REQ-056] a turn splits into sentences at a full stop, a question mark, an exclamation mark and a line break", () => {
    const split = (s: string) => sentences(s).map((x) => x.orig);
    expect(split("Is it one city? Yes! I would start there. Then stop")).toEqual(["Is it one city?", "Yes!", "I would start there.", "Then stop"]);
    expect(split("first line\nsecond line")).toEqual(["first line", "second line"]);
    expect(split("Really?! Wait... done.")).toEqual(["Really?!", "Wait...", "done."]);
    expect(split("It costs 2.5 pounds at shop.example today.")).toEqual(["It costs 2.5 pounds at shop.example today."]);
    expect(split("  \n ")).toEqual([]);
  });
  it("[REQ-056] curly quotes and runs of white space are made plain, and the case is kept", () => {
    expect(normalise("  It\u2019s   a \u201Cbig\u201D\n\nshop ")).toBe("It's a \"big\" shop");
  });
  it("[REQ-056] detectors read lower case text with the fillers and the commas around them removed", () => {
    expect(clean("Um, so, uh,  I would, you know, open.")).toBe("so, i would, open.");
    expect(clean("It is, like, big, ummm , yes.")).toBe("it is, big, yes.");
  });
  it("[REQ-056] [REQ-057] a filler that starts a sentence keeps the space after the full stop, so two figures stay two", () => {
    expect(clean("The rent is £40. Um, 90 people come.")).toBe("the rent is £40. 90 people come.");
    expect(extractFigures(clean("The rent is £40. Um, 90 people come.")).map((f) => f.value)).toEqual([40, 90]);
    expect(clean("Is it 40? Uh, 90!")).toBe("is it 40? 90!");
  });
  it("[REQ-073] words and fillers are counted over any white space, whatever the case", () => {
    expect(wordCount("  one   two\nthree ")).toBe(3);
    expect(wordCount("   ")).toBe(0);
    expect(countFillers("Ummm, UH I mean the er umbrella, you know, basically erm")).toBe(7);
  });
  it("[REQ-056] a term matches whole words in any case, and a trailing star matches a stem", () => {
    expect(matchesTerm("The RENT is high", "rent")).toBe(true);
    expect(matchesTerm("the current price", "rent")).toBe(false);
    expect(matchesTerm("Customers came", "customer*")).toBe(true);
    expect(matchesTerm("Customers came", "customer")).toBe(false);
    expect(matchesTerm("the q3 (net) margin", "(net)")).toBe(true);
    expect(matchesTerm("the q3 net margin", "n.t")).toBe(false);
  });
});
