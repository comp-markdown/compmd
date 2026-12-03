import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { serverCommand } from "./server-command.ts";

describe("serverCommand", () => {
  it("takes the setting, then the shipped binary, then the PATH's", () => {
    const shipped = join("/ext", "server", "compmd-lsp");
    expect(serverCommand(" /opt/compmd-lsp ", "/ext", "darwin", () => true)).toBe("/opt/compmd-lsp");
    expect(serverCommand("", "/ext", "darwin", (path) => path === shipped)).toBe(shipped);
    expect(serverCommand("", "/ext", "win32", (path) => path === join("/ext", "server", "compmd-lsp.exe"))).toBe(join("/ext", "server", "compmd-lsp.exe"));
    expect(serverCommand("", "/ext", "linux", () => false)).toBe("compmd-lsp");
  });
});
