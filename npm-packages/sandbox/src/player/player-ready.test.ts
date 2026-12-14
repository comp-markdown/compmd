import { describe, expect, it } from "vitest";
import { isPlayerReady, PLAYER_READY } from "./player-ready.ts";

describe("the player page's word that it listens", () => {
  it("is known by its marker alone", () => {
    expect(isPlayerReady(PLAYER_READY)).toBe(true);
    expect(isPlayerReady({ compmd: "player-ready", more: 1 })).toBe(true);
    for (const data of [null, "player-ready", { compmd: "other" }, { url: "https://a.example/", allow: [], title: "" }]) expect(isPlayerReady(data), JSON.stringify(data)).toBe(false);
  });
});
