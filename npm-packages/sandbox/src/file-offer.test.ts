import type { FileParam } from "@compmd/render";
import { describe, expect, it } from "vitest";
import { hasReaderClick, offerFile } from "./file-offer.ts";
import { HostFiles } from "./host-files.ts";

const BUDGET: FileParam = { key: "src", url: "./budget.xlsx", destination: "file", pack: false, read: false };
const REMOTE: FileParam = { ...BUDGET, url: "https://files.example.org/budget.xlsx" };

/** A window whose reader clicked, or didn't, as far as its `navigator` says. */
const windowWith = (isActive: boolean | undefined): Window => {
  const navigator = isActive === undefined ? {} : { userActivation: { isActive } };
  return { navigator } as unknown as Window;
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
    await offerFile(windowWith(false), files(), BUDGET, (url) => opened.push(url), (url) => linked.push(url));
    await offerFile(windowWith(false), files(), REMOTE, undefined, (url) => linked.push(url));
    expect([opened, linked]).toEqual([[], []]);
  });

  it("gives the host's own way the address and the name", async () => {
    const opened: [string, string][] = [];
    await offerFile(windowWith(true), files(), BUDGET, (url, name) => opened.push([url, name]), () => undefined);
    expect(opened).toEqual([["./budget.xlsx", "budget.xlsx"]]);
  });

  it("opens a remote file as a link", async () => {
    const linked: string[] = [];
    await offerFile(windowWith(true), files(), REMOTE, undefined, (url) => linked.push(url));
    expect(linked).toEqual(["https://files.example.org/budget.xlsx"]);
  });
});
