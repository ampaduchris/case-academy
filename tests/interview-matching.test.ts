import { describe, expect, it } from "vitest";
import { matchTopics, requestData, VAGUE_LINE, NONE_LINE } from "../src/interview/match";

const topics = [
  { id: "a", terms: ["measure*"], answer: "A" },
  { id: "b", terms: ["count"], answer: "B" },
];
const data = [
  { id: "d1", keywords: ["volume", "bookings"], text: "one" },
  { id: "d2", keywords: ["price"], text: "two" },
  { id: "d3", keywords: ["cost", "repairs"], need: 2, text: "three" },
  { id: "d4", keywords: ["fleet"], text: "four" },
];

describe("clarification topics", () => {
  it("[REQ-030] a stem term matches a longer word and not a word that merely contains the stem", () => {
    expect(matchTopics("How was it measured?", topics, [])).toEqual(["a"]);
    expect(matchTopics("Is it immeasurable?", topics, [])).toEqual([]);
  });
  it("[REQ-030] a whole-word term does not match inside another word", () => {
    expect(matchTopics("Do we count the visits?", topics, [])).toEqual(["b"]);
    expect(matchTopics("Which country is it?", topics, [])).toEqual([]);
  });
  it("[REQ-030] a statement with no question gets no answer", () => {
    expect(matchTopics("We measured it.", topics, [])).toEqual([]);
  });
  it("[REQ-030] a second question on the same topic gets no second answer", () => {
    expect(matchTopics("How was it measured?", topics, ["a"])).toEqual([]);
  });
});

describe("data on request", () => {
  it("[REQ-031] one keyword of an item with need 2 does not unlock it", () => {
    expect(requestData("Can I see the cost?", data, []).unlock).toEqual([]);
    expect(requestData("Can I see the cost and the repairs?", data, []).unlock).toEqual(["d3"]);
  });
  it("[REQ-031] a statement with the keywords and no request does not unlock", () => {
    expect(requestData("The volume matters here.", data, []).unlock).toEqual([]);
  });
  it("[REQ-031] a request frame without a question mark unlocks", () => {
    expect(requestData("Could I have the volume please.", data, []).unlock).toEqual(["d1"]);
  });
  it("[REQ-031] an unlocked item is not unlocked twice", () => {
    expect(requestData("What is the volume?", data, ["d1"]).unlock).toEqual([]);
  });
  it("[REQ-032] a vague request gives the fixed line and no unlock", () => {
    const r = requestData("Do you have any data?", data, []);
    expect(r.unlock).toEqual([]);
    expect(r.line).toBe(VAGUE_LINE);
    expect(VAGUE_LINE).toBe("On what specifically?");
  });
  it("[REQ-033] one turn unlocks at most two items, in content order", () => {
    const r = requestData("Can I see the fleet, the price and the volume?", data, []);
    expect(r.unlock).toEqual(["d1", "d2"]);
  });
  it("[REQ-038] a request that names nothing the item holds gets the fixed line and no unlock", () => {
    const r = requestData("Can I see the staff turnover?", data, []);
    expect(r.unlock).toEqual([]);
    expect(r.line).toBe(NONE_LINE);
    expect(NONE_LINE).toBe("I do not have that. What else would help?");
  });
  it("[REQ-038] a request with a keyword of an item already unlocked gets no fixed line", () => {
    expect(requestData("What is the volume again?", data, ["d1"]).line).toBeNull();
  });
});
