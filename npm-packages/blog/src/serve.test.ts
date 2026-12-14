import type { ServerResponse } from "node:http";
import { describe, expect, it } from "vitest";
import type { Site } from "./build.ts";
import { sendBlogFile } from "./serve.ts";

const FRAMES = "compmd/frames/0123456789abcdef/";

/** The headers `sendBlogFile` sends for `file` of a site holding it. */
function headersOf(file: string): Record<string, string> {
  let sent: Record<string, string> = {};
  const response = {
    writeHead(_status: number, headers: Record<string, string>) {
      sent = headers;
      return response;
    },
    end() {
      return response;
    },
  };
  sendBlogFile(response as unknown as ServerResponse, { files: new Map([[file, "<!doctype html>"]]) } as unknown as Site, file);
  return sent;
}

describe("a file of the blog, served", () => {
  it("is a frame document with the contract's sandbox, and the player page without it", () => {
    expect(headersOf(`${FRAMES}strict.html`)["Content-Security-Policy"]).toBe("sandbox allow-scripts");
    const player = headersOf(`${FRAMES}player.html`);
    expect(player).not.toHaveProperty("Content-Security-Policy");
    expect(player["Access-Control-Allow-Origin"]).toBe("*");
  });

  it("is a pack's file with the sandbox, whatever its name, and a page of the blog without the contract's headers", () => {
    expect(headersOf("compmd/packs/@kit/bars@1.0.0/player.html")["Content-Security-Policy"]).toBe("sandbox allow-scripts");
    expect(headersOf("first/index.html")).not.toHaveProperty("Content-Security-Policy");
  });
});
