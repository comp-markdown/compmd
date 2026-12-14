import { describe, expect, it } from "vitest";
import { CONTRACT_HEADERS, contractHeadersOf, PLAYER_HEADERS } from "./contract.ts";

describe("the contract's headers of a file", () => {
  it("are the contract's for every file but the frames' player page", () => {
    for (const path of ["frames/0123456789abcdef/strict.html", "frames/0123456789abcdef/runtime.js", "packs/@kit/drawn@1.0.0/dist/drawn.js", "frames/0123456789abcdef/player.html.js", "frames/0123456789abcdef/notplayer.html"]) {
      expect(contractHeadersOf(path), path).toBe(CONTRACT_HEADERS);
    }
  });

  it("keep their sandbox for a pack's file named player.html, and any path but a frames' build's own", () => {
    for (const path of ["packs/@kit/bars@1.0.0/player.html", "packs/@kit/bars@1.0.0/frames/x/player.html", "player.html", "frames/player.html", "frames/a/b/player.html", "/compmd/frames/0123456789abcdef/player.html"]) {
      expect(contractHeadersOf(path), path).toBe(CONTRACT_HEADERS);
    }
  });

  it("are the contract's without its sandbox for the frames' player page, which would leave its provider's page opaque", () => {
    expect(contractHeadersOf("frames/0123456789abcdef/player.html")).toBe(PLAYER_HEADERS);
    expect(PLAYER_HEADERS).toEqual({ ...CONTRACT_HEADERS, "Content-Security-Policy": undefined });
    expect(Object.keys(PLAYER_HEADERS)).not.toContain("Content-Security-Policy");
  });
});
