import type { FileOffer, FileParam } from "@compmd/render";
import { describe, expect, it } from "vitest";
import { hasReaderClick, offerFile } from "./file-offer.ts";
import { HostFiles } from "./host-files.ts";

const BUDGET: FileParam = { key: "src", url: "./budget.xlsx", destination: "file", pack: false, read: false };
const REMOTE: FileParam = { ...BUDGET, url: "https://files.example.org/budget.xlsx" };

/** A window whose reader clicked, or didn't, as far as its `navigator` says. */
const windowWith = (isActive: boolean | undefined): Window => {
  const navigator = isActive === undefined ? {} : { userActivation: { isActive } };
  return { navigator, location: { origin: "https://docs.example.com" } } as unknown as Window;
};

const files = () => new HostFiles(() => Promise.resolve(new Response("xlsx")), "https://docs.example.com/notes/");

describe("hasReaderClick", () => {
  it("is the window's transient user activation, and false where the browser can't say", () => {
    expect(hasReaderClick(windowWith(true))).toBe(true);
    expect(hasReaderClick(windowWith(false))).toBe(false);
    expect(hasReaderClick(windowWith(undefined))).toBe(false);
  });
});

// The download a file of the page's origin becomes is test/files.test.ts's, in a page.
describe("offerFile", () => {
  it("does nothing without a reader's click", async () => {
    const opened: string[] = [];
    const linked: string[] = [];
    await offerFile(windowWith(false), files(), BUDGET, undefined, (url) => opened.push(url), (url) => linked.push(url));
    await offerFile(windowWith(false), files(), REMOTE, "view", undefined, (url) => linked.push(url));
    expect([opened, linked]).toEqual([[], []]);
  });

  it("gives the host's own way the address, the name and how the reader asked", async () => {
    const opened: [string, string, FileOffer | undefined][] = [];
    for (const how of [undefined, "save", "view"] as const) await offerFile(windowWith(true), files(), BUDGET, how, (url, name, asked) => opened.push([url, name, asked]), () => undefined);
    expect(opened).toEqual([
      ["./budget.xlsx", "budget.xlsx", undefined],
      ["./budget.xlsx", "budget.xlsx", "save"],
      ["./budget.xlsx", "budget.xlsx", "view"],
    ]);
  });

  it("opens a remote file as a link, to save it or to view it", async () => {
    const linked: string[] = [];
    for (const how of [undefined, "save", "view"] as const) await offerFile(windowWith(true), files(), REMOTE, how, undefined, (url) => linked.push(url));
    expect(linked).toEqual(Array(3).fill("https://files.example.org/budget.xlsx"));
  });

  it("views a file of the page's origin at its own address, in a new tab", async () => {
    const tabs: string[] = [];
    const window = { navigator: { userActivation: { isActive: true } }, location: { origin: "https://docs.example.com" }, open: (url: string) => tabs.push(url) } as unknown as Window;
    await offerFile(window, files(), BUDGET, "view", undefined, () => undefined);
    expect(tabs).toEqual(["https://docs.example.com/notes/budget.xlsx"]);
  });
});
