import { describe, expect, it } from "vitest";
import { cardsOf, cardsOfListed, groupCards, sortCards, type Entry, type ListedPack } from "./pack-index.ts";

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
      also: [],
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

  it("names the components on a shared card on it, their keywords among its own, with no card of their own", () => {
    const qr: Entry = {
      name: "@comp-markdown/qr-code",
      version: "0.2.0",
      keywords: ["compmd-pack", "print"],
      components: [
        { name: "qr-code", kind: "compmd", signature: { ...signature("A QR code."), keywords: ["qr"] } },
        { name: "qr-wifi", kind: "compmd", signature: { ...signature("A QR code that joins a network."), keywords: ["wifi"] } },
        { name: "qr-event", kind: "compmd", signature: { ...signature(), keywords: ["calendar"] } },
      ],
      cards: { "qr-code": ["qr-wifi", "qr-event"] },
    };
    expect(cardsOf(qr)).toEqual([expect.objectContaining({ name: "qr-code", also: ["qr-wifi", "qr-event"], keywords: ["qr", "wifi", "calendar", "print"] })]);
    expect(groupCards(cardsOf(qr), "calendar").flatMap((section) => section.cards.map(({ name }) => name))).toEqual(["qr-code"]);
  });

  it("gives a pack's functions one card after its components, named by their namespace, in the pack's group", () => {
    const text: Entry = {
      name: "@kit/text-tools",
      version: "1.0.0",
      category: "text",
      description: "Text, tidied.",
      keywords: ["compmd", "writing"],
      components: [{ name: "pull-quote", kind: "compmd", signature: signature("A quote set apart.") }],
      functions: [{ name: "slug", signature: { params: [], returns: "string", doc: "A title as an address's last part." } }],
      preview: "preview.png",
    };
    expect(cardsOf(text, { week: 5, month: 20 })).toEqual([
      expect.objectContaining({ name: "pull-quote" }),
      { name: "textTools", functions: ["slug"], summary: "Text, tidied.", pack: "@kit/text-tools", version: "1.0.0", group: "text", picture: "packs/@kit/text-tools/1.0.0/preview.png", parts: [], also: [], keywords: ["writing"], weeklyDownloads: 5 },
    ]);
    expect(groupCards(cardsOf(text), "SLUG").flatMap((section) => section.cards.map(({ name }) => name))).toEqual(["textTools"]);
  });
});

describe("cardsOfListed", () => {
  const listed: ListedPack = {
    name: "@compmd/basics",
    builtIn: true,
    category: "layout",
    components: ["tabs", "tab", "steps"],
    componentSummaries: [
      { name: "tabs", summary: "Panels a reader switches between.", preview: "packs/@compmd/basics/0.15.0/previews/tabs.png", parts: ["tab"], keywords: ["panels"] },
      { name: "steps", category: "text" },
    ],
    preview: "packs/@compmd/basics/0.15.0/preview.png",
    versions: ["0.15.0", "0.14.0"],
    downloads: { week: 12, month: 40 },
  };

  it("gives the cards packs.json summarises, as an entry's would be, with no entry read", () => {
    expect(cardsOfListed(listed)).toEqual([
      { name: "tabs", summary: "Panels a reader switches between.", pack: "@compmd/basics", version: "0.15.0", group: "layout", picture: "packs/@compmd/basics/0.15.0/previews/tabs.png", parts: ["tab"], also: [], keywords: ["panels"], weeklyDownloads: 12 },
      { name: "steps", pack: "@compmd/basics", version: "0.15.0", group: "text", picture: "packs/@compmd/basics/0.15.0/preview.png", parts: [], also: [], keywords: [], weeklyDownloads: 12 },
    ]);
  });

  it("gives a card the components packs.json names on it", () => {
    const qr: ListedPack = { name: "@comp-markdown/qr-code", components: ["qr-code", "qr-wifi"], componentSummaries: [{ name: "qr-code", also: ["qr-wifi"] }], versions: ["0.2.0"] };
    expect(cardsOfListed(qr)).toEqual([expect.objectContaining({ name: "qr-code", also: ["qr-wifi"] })]);
    expect(groupCards(cardsOfListed(qr), "wifi").flatMap((section) => section.cards.map(({ name }) => name))).toEqual(["qr-code"]);
  });

  it("gives a pack's functions one card, a pack of functions alone too", () => {
    const text: ListedPack = { name: "@kit/text-tools", category: "nothing known", summary: "Text, tidied.", components: [], componentSummaries: [], functions: ["slug", "initials"], versions: ["1.0.0"] };
    expect(cardsOfListed(text)).toEqual([{ name: "textTools", functions: ["slug", "initials"], summary: "Text, tidied.", pack: "@kit/text-tools", version: "1.0.0", group: "other", parts: [], also: [], keywords: [] }]);
  });

  it("gives none for a packs.json written before summaries, or a pack with no version", () => {
    expect(cardsOfListed({ name: "@kit/old", components: ["old"], versions: ["1.0.0"] })).toEqual([]);
    expect(cardsOfListed({ ...listed, versions: [] })).toEqual([]);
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
