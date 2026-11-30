import { describe, expect, it } from "vitest";
import { wordsOf } from "./words.ts";

describe("wordsOf", () => {
  it("reads the fields a use names, heaviest first, weights written as text too, empty words and weights of 0 left out", () => {
    const rows = [
      { topic: "parking", count: "31" },
      { topic: "tides", count: 42 },
      { topic: "", count: 5 },
      { topic: "fog", count: 0 },
      { count: 3 },
    ];
    expect(wordsOf(rows, { text: "topic", size: "count" })).toEqual([
      { text: "tides", weight: 42 },
      { text: "parking", weight: 31 },
    ]);
  });

  it("names the row whose weight isn't a number of 0 or more", () => {
    expect(() => wordsOf([{ text: "tides", size: "many" }], { text: "text", size: "size" })).toThrow("row 1's `size` isn't a weight");
    expect(() => wordsOf([{ text: "a", size: 1 }, { text: "tides", size: -2 }], { text: "text", size: "size" })).toThrow("row 2's");
  });
});
