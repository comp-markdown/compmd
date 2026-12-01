import { describe, expect, it } from "vitest";
import { snippet, typing } from "./search.ts";

describe("typing, which keeps `/` a character where the reader writes", () => {
  /** Whether a `/` pressed on `target` is typing, as the page's own listener sees it. */
  const seen = (target: Element) => {
    let found: boolean | undefined;
    const listen = (event: Event) => (found = typing(event));
    document.addEventListener("keydown", listen);
    target.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true, composed: true }));
    document.removeEventListener("keydown", listen);
    return found;
  };

  it("is typing in a field, and not elsewhere in the page", () => {
    const input = document.body.appendChild(document.createElement("input"));
    const paragraph = document.body.appendChild(document.createElement("p"));
    expect(seen(input)).toBe(true);
    expect(seen(paragraph)).toBe(false);
    input.remove();
    paragraph.remove();
  });
  // A field in a shadow root, as the playground's editor is, is in playground/test/search-key.test.ts: happy-dom
  // doesn't retarget an event from a shadow root, so only a browser shows it.
});

describe("snippet", () => {
  it("shows the text around the first word found, each word found marked", () => {
    const text = "A document loads its data before it renders, and fetches remote data while it is read, data by data.";
    expect(snippet(text, ["fetch"], 40)).toEqual([
      { text: "…and ", marked: false },
      { text: "fetch", marked: true },
      { text: "es remote data while it is…", marked: false },
    ]);
  });

  it("marks a word whatever its case, and shows the start when none is found", () => {
    expect(snippet("Data, then DATA.", ["data"])).toEqual([
      { text: "Data", marked: true },
      { text: ", then ", marked: false },
      { text: "DATA", marked: true },
      { text: ".", marked: false },
    ]);
    expect(snippet("Nothing here.", ["absent"])).toEqual([{ text: "Nothing here.", marked: false }]);
    expect(snippet("Nothing here.", [])).toEqual([{ text: "Nothing here.", marked: false }]);
  });

  it("reads a word with a regular expression's characters as text", () => {
    expect(snippet("Use a+b here.", ["a+b"])).toEqual([
      { text: "Use ", marked: false },
      { text: "a+b", marked: true },
      { text: " here.", marked: false },
    ]);
  });
});
