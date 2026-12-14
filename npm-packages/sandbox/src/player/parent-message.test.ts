import { describe, expect, it } from "vitest";
import { parentMessageOf, type PlayerWindow } from "./parent-message.ts";

const parent = { name: "the host's page" };
const own: PlayerWindow = { parent };
const data = { url: "https://www.youtube-nocookie.com/embed/abc", allow: ["fullscreen"], title: "A talk" };

describe("the message the player page takes", () => {
  it("is its parent's player message", () => {
    expect(parentMessageOf({ source: parent, data }, own)).toEqual(data);
  });

  it("isn't a sibling frame's, nor one of its own (P2)", () => {
    expect(parentMessageOf({ source: { name: "a sibling" }, data }, own)).toBeUndefined();
    expect(parentMessageOf({ source: own, data }, own)).toBeUndefined();
    expect(parentMessageOf({ source: null, data }, own)).toBeUndefined();
  });

  it("is none for a page with no parent: opened on its own, it frames nothing", () => {
    const alone: PlayerWindow = { get parent() {
      return alone;
    } };
    expect(parentMessageOf({ source: alone, data }, alone)).toBeUndefined();
  });

  it("isn't its parent's message of another shape", () => {
    expect(parentMessageOf({ source: parent, data: { url: "javascript:alert(1)", allow: [], title: "" } }, own)).toBeUndefined();
    expect(parentMessageOf({ source: parent, data: { url: "https://a.example/", allow: [1], title: "" } }, own)).toBeUndefined();
    expect(parentMessageOf({ source: parent, data: "https://a.example/" }, own)).toBeUndefined();
  });
});
