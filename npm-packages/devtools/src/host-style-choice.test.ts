// The host style the writer chose, kept in a cookie and read back; one the tools don't know is none.

import { afterEach, describe, expect, it } from "vitest";
import { chosenHostStyle, keepHostStyle } from "./host-style-choice.ts";

afterEach(() => {
  document.cookie = "compmd-host-style=; path=/; max-age=0";
  document.cookie = "other=; path=/; max-age=0";
});

describe("the host style chosen", () => {
  it("is none until one is kept", () => {
    expect(chosenHostStyle(document)).toBeUndefined();
  });

  it("is the one kept last, among the page's other cookies", () => {
    document.cookie = "other=1; path=/";
    keepHostStyle(document, "terminal");
    keepHostStyle(document, "magazine");
    expect(chosenHostStyle(document)).toBe("magazine");
  });

  it("is none when the cookie names a style the tools don't have", () => {
    document.cookie = "compmd-host-style=neon; path=/";
    expect(chosenHostStyle(document)).toBeUndefined();
  });
});
