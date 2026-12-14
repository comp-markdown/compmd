import { describe, expect, it } from "vitest";
import { CONTRACT_HEADERS, contractHeadersOf, PLAYER_HEADERS } from "./contract.ts";

describe("the contract's headers of a file", () => {
  it("are the contract's for every file but the player page", () => {
    for (const path of ["frames/0123456789abcdef/strict.html", "frames/0123456789abcdef/runtime.js", "packs/@kit/drawn@1.0.0/dist/drawn.js", "player.html.js", "notplayer.html"]) {
      expect(contractHeadersOf(path), path).toBe(CONTRACT_HEADERS);
    }
  });

  it("are the contract's without its sandbox for the player page, which would leave its provider's page opaque", () => {
    expect(contractHeadersOf("frames/0123456789abcdef/player.html")).toBe(PLAYER_HEADERS);
    expect(contractHeadersOf("/compmd/frames/0123456789abcdef/player.html")).toBe(PLAYER_HEADERS);
    expect(contractHeadersOf("player.html")).toBe(PLAYER_HEADERS);
    expect(PLAYER_HEADERS).toEqual({ ...CONTRACT_HEADERS, "Content-Security-Policy": undefined });
    expect(Object.keys(PLAYER_HEADERS)).not.toContain("Content-Security-Policy");
  });
});
