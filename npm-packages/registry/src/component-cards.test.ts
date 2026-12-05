import { describe, expect, it } from "vitest";
import { cardsOf, groupCards, sortCards, type Entry } from "./pack-index.ts";

const signature = (doc?: string) => ({ params: [], ...(doc === undefined ? {} : { doc }) });

const CORE: Entry = {
  name: "@compmd/core",
  version: "0.15.0",
  builtIn: true,
  components: [
    { name: "grid", kind: "host", category: "layout", keywords: ["columns", "design"], signature: signature("Blocks in a grid.\nAs many columns as fit.") },
    { name: "box", kind: "host", category: "layout", signature: signature("A box.") },
    { name: "if", kind: "host", category: "logic", signature: signature("A part shown when true.") },
  ],
  preview: "preview.png",
  previews: { box: "previews/box.png" },
};

const BASICS: Entry = {
  name: "@compmd/basics",
  version: "0.15.0",
  builtIn: true,
  components: [
    { name: "tabs", kind: "host", category: "layout", signature: signature("Panels a reader switches between.") },
    { name: "tab", kind: "host", category: "layout", parent: "tabs", signature: signature("One panel.") },
  ],
};

const TIMELINE: Entry = {
  name: "@comp-markdown/timeline",
  version: "0.3.0",
  category: "text",
  keywords: ["compmd", "compmd-pack", "history", "dates"],
  components: [
    { name: "timeline", kind: "compmd", signature: signature("Dates along a line.") },
    { name: "event", kind: "compmd", signature: signature() },
  ],
  preview: "preview.png",
};

const ODD: Entry = { name: "@kit/maps", version: "1.0.0", category: "maps", components: [{ name: "map", kind: "code", language: "js", signature: signature() }] };
const NONE: Entry = { name: "@kit/misc", version: "1.0.0", components: [{ name: "thing", kind: "compmd", signature: signature() }] };

describe("cardsOf", () => {
  it("lists a component as its signature says, before the keys the built-ins' first entries had", () => {
    const notes: Entry = {
      name: "@kit/notes",
      version: "1.0.0",
      category: "text",
      components: [
        { name: "notes", kind: "compmd", category: "data", signature: { ...signature("Notes in the margin."), category: "layout", keywords: ["margin"] } },
        { name: "note", kind: "compmd", signature: { ...signature("One note."), parent: "notes" } },
      ],
    };
    expect(cardsOf(notes)).toEqual([expect.objectContaining({ name: "notes", group: "layout", parts: ["note"], keywords: ["margin"] })]);
  });

  it("gives a card per component, its summary the doc's first line, its own picture else its pack's", () => {
    expect(cardsOf(CORE)[0]).toEqual({
      name: "grid",
      summary: "Blocks in a grid.",
      pack: "@compmd/core",
      version: "0.15.0",
      group: "layout",
      picture: "packs/@compmd/core/0.15.0/preview.png",
      parts: [],
      keywords: ["columns", "design"],
    });
    expect(cardsOf(CORE)[1]?.picture).toBe("packs/@compmd/core/0.15.0/previews/box.png");
    expect(cardsOf(TIMELINE).map(({ name, group, summary }) => [name, group, summary])).toEqual([
      ["timeline", "text", "Dates along a line."],
      ["event", "text", undefined],
    ]);
  });

  it("groups by the component's category, else its pack's, else other", () => {
    expect(cardsOf(CORE).map(({ group }) => group)).toEqual(["layout", "layout", "logic"]);
    expect(cardsOf(ODD)[0]?.group).toBe("maps");
    expect(cardsOf(NONE)[0]?.group).toBe("other");
    expect(cardsOf(ODD)[0]?.picture).toBeUndefined();
  });

  it("gives a component with a parent no card, and names it among its parent's parts", () => {
    expect(cardsOf(BASICS).map(({ name, parts }) => [name, parts])).toEqual([["tabs", ["tab"]]]);
  });

  it("searches by the component's keywords and its pack's, not compmd's own", () => {
    expect(cardsOf(TIMELINE)[0]?.keywords).toEqual(["history", "dates"]);
  });
});

describe("groupCards", () => {
  const cards = [...cardsOf(TIMELINE), ...cardsOf(ODD), ...cardsOf(NONE), ...cardsOf(CORE), ...cardsOf(BASICS)];

  it("groups the known categories in the list's order, then any other by name, then other, each by name", () => {
    expect(groupCards(cards, "").map(({ group, cards: kept }) => [group, kept.map(({ name }) => name)])).toEqual([
      ["layout", ["box", "grid", "tabs"]],
      ["logic", ["if"]],
      ["text", ["event", "timeline"]],
      ["maps", ["map"]],
      ["other", ["thing"]],
    ]);
  });

  it("keeps the cards each word of the filter is in: name, summary, pack, group, parts or keywords", () => {
    const names = (filter: string) => groupCards(cards, filter).flatMap((section) => section.cards.map(({ name }) => name));
    expect(names("blocks")).toEqual(["grid"]);
    expect(names("design")).toEqual(["grid"]);
    expect(names("history")).toEqual(["event", "timeline"]);
    expect(names("tab")).toEqual(["tabs"]);
    expect(names("logic")).toEqual(["if"]);
    expect(names("nothing at all")).toEqual([]);
  });
});

describe("sortCards", () => {
  const cards = [...cardsOf(TIMELINE, { week: 40, month: 150 }), ...cardsOf(ODD, { week: 90, month: 300 }), ...cardsOf(NONE)];

  it("gives each card its pack's weekly downloads", () => {
    expect(cards.map(({ name, weeklyDownloads }) => [name, weeklyDownloads])).toEqual([
      ["timeline", 40],
      ["event", 40],
      ["map", 90],
      ["thing", undefined],
    ]);
  });

  it("lists the most downloaded first, ties by name, those with no count last; or all by name; kept by the filter", () => {
    expect(sortCards(cards, "", "downloads").map(({ name }) => name)).toEqual(["map", "event", "timeline", "thing"]);
    expect(sortCards(cards, "", "name").map(({ name }) => name)).toEqual(["event", "map", "thing", "timeline"]);
    expect(sortCards(cards, "history", "downloads").map(({ name }) => name)).toEqual(["event", "timeline"]);
  });
});
