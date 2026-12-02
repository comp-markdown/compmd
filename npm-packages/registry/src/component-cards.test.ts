import { describe, expect, it } from "vitest";
import { cardsOf, groupCards, type Entry } from "./pack-index.ts";

const signature = (doc?: string) => ({ params: [], ...(doc === undefined ? {} : { doc }) });

const CORE: Entry = {
  name: "@compmd/core",
  version: "0.15.0",
  builtIn: true,
  components: [
    { name: "grid", kind: "host", signature: signature("Blocks in a grid.\nAs many columns as fit.") },
    { name: "box", kind: "host", signature: signature("A box.") },
  ],
  preview: "preview.png",
  previews: { box: "previews/box.png" },
};

const TIMELINE: Entry = {
  name: "@comp-markdown/timeline",
  version: "0.3.0",
  category: "text",
  components: [
    { name: "timeline", kind: "compmd", signature: signature("Dates along a line.") },
    { name: "event", kind: "compmd", signature: signature() },
  ],
  preview: "preview.png",
};

const ODD: Entry = { name: "@kit/maps", version: "1.0.0", category: "maps", components: [{ name: "map", kind: "code", language: "js", signature: signature() }] };

describe("cardsOf", () => {
  it("gives a card per component, its summary the doc's first line, its own picture else its pack's", () => {
    expect(cardsOf(CORE)).toEqual([
      { name: "grid", summary: "Blocks in a grid.", pack: "@compmd/core", version: "0.15.0", group: "common", picture: "packs/@compmd/core/0.15.0/preview.png" },
      { name: "box", summary: "A box.", pack: "@compmd/core", version: "0.15.0", group: "common", picture: "packs/@compmd/core/0.15.0/previews/box.png" },
    ]);
    expect(cardsOf(TIMELINE).map(({ name, group, summary }) => [name, group, summary])).toEqual([
      ["timeline", "text", "Dates along a line."],
      ["event", "text", undefined],
    ]);
  });

  it("puts a built-in's under Common, and a category the companion doesn't list under Other", () => {
    expect(cardsOf(ODD)[0]?.group).toBe("other");
    expect(cardsOf(ODD)[0]?.picture).toBeUndefined();
  });
});

describe("groupCards", () => {
  const cards = [...cardsOf(TIMELINE), ...cardsOf(ODD), ...cardsOf(CORE)];

  it("groups the cards Common first, then the companion's categories, each by name", () => {
    expect(groupCards(cards, "").map(({ group, cards: kept }) => [group, kept.map(({ name }) => name)])).toEqual([
      ["common", ["box", "grid"]],
      ["text", ["event", "timeline"]],
      ["other", ["map"]],
    ]);
  });

  it("keeps the cards each word of the filter is in: name, summary, pack or group", () => {
    expect(groupCards(cards, "blocks").flatMap((section) => section.cards.map(({ name }) => name))).toEqual(["grid"]);
    expect(groupCards(cards, "columns")).toEqual([]);
    expect(groupCards(cards, "common box").flatMap((section) => section.cards.map(({ name }) => name))).toEqual(["box"]);
    expect(groupCards(cards, "timeline").flatMap((section) => section.cards.map(({ name }) => name))).toEqual(["event", "timeline"]);
    expect(groupCards(cards, "nothing at all")).toEqual([]);
  });
});
