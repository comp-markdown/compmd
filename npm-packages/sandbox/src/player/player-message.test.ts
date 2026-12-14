import { describe, expect, it } from "vitest";
import { playerMessageOf } from "./player-message.ts";

describe("a player message", () => {
  it("is a web page's address, its features and a title", () => {
    expect(playerMessageOf({ url: "https://a.example/embed", allow: ["fullscreen"], title: "A talk" })).toEqual({ url: "https://a.example/embed", allow: ["fullscreen"], title: "A talk" });
    expect(playerMessageOf({ url: "http://localhost:4812/embed", allow: [], title: "" })).toEqual({ url: "http://localhost:4812/embed", allow: [], title: "" });
  });

  it("is none for another scheme, an address that isn't one, or another shape", () => {
    for (const data of [
      { url: "javascript:alert(1)", allow: [], title: "" },
      { url: "data:text/html,hi", allow: [], title: "" },
      { url: "not an address", allow: [], title: "" },
      { url: "https://a.example/", allow: "fullscreen", title: "" },
      { url: "https://a.example/", allow: [], title: 1 },
      null,
      "https://a.example/",
    ]) {
      expect(playerMessageOf(data), JSON.stringify(data)).toBeUndefined();
    }
  });
});
