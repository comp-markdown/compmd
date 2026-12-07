import { describe, expect, it } from "vitest";
import { sharedCardProblems } from "./shared-cards.ts";

const EXPORTED = ["qr-code", "qr-wifi", "qr-event", "qr-place"];

describe("sharedCardProblems", () => {
  it("finds nothing wrong with cards of exported components, or with none", () => {
    expect(sharedCardProblems({ "qr-code": ["qr-wifi", "qr-event"] }, EXPORTED)).toEqual([]);
    expect(sharedCardProblems(undefined, EXPORTED)).toEqual([]);
    expect(sharedCardProblems({ "qr-code": ["qr-fax"] }, "*")).toEqual([]);
  });

  it("finds a name the document doesn't export, a card on a card and a component on two cards", () => {
    expect(sharedCardProblems({ "qr-code": ["qr-fax", "qr-place", "qr-wifi"], "qr-place": ["qr-wifi"], "qr-pager": ["qr-event"] }, EXPORTED)).toEqual([
      "package.json's `compmd.cards` names qr-fax, which the document doesn't export: tools ignore it",
      "package.json's `compmd.cards.qr-code` names qr-place, which has a card of its own: tools ignore it there",
      "package.json's `compmd.cards` puts qr-wifi on two cards: tools show it on the first",
      "package.json's `compmd.cards` names qr-pager, which the document doesn't export: tools ignore it",
    ]);
  });

  it("finds a field that isn't a map of lists of names", () => {
    expect(sharedCardProblems(["qr-code"], EXPORTED)).toEqual(["package.json's `compmd.cards` is [\"qr-code\"]: give each component's name to the list of components on its card"]);
    expect(sharedCardProblems({ "qr-code": "qr-wifi" }, EXPORTED)).toEqual(["package.json's `compmd.cards.qr-code` is \"qr-wifi\": give each component's name to the list of components on its card"]);
  });
});
