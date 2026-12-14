import { describe, expect, it } from "vitest";
import { headersFile } from "./headers.ts";

describe("headersFile", () => {
  it("gives the frames and the packs under the prefix the contract's headers, then takes the sandbox off the frames' player page", () => {
    const headers = [
      "  Content-Security-Policy: sandbox allow-scripts",
      "  Access-Control-Allow-Origin: *",
      "  Access-Control-Expose-Headers: *",
      "  X-Content-Type-Options: nosniff",
      "  Cache-Control: max-age=31536000, immutable",
    ].join("\n");
    const player = "/compmd/frames/:hash/player.html\n  ! Content-Security-Policy";
    expect(headersFile("/compmd/")).toBe(`/compmd/frames/*\n${headers}\n\n/compmd/packs/*\n${headers}\n\n${player}\n`);
  });

  it("detaches the sandbox after the rule that sets it, which a host reads in order", () => {
    const file = headersFile("/");
    expect(file.indexOf("! Content-Security-Policy")).toBeGreaterThan(file.lastIndexOf("Content-Security-Policy: sandbox"));
  });
});
