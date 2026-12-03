import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { serverCommand } from "./server-command.ts";

describe("serverCommand", () => {
  const leave = () => undefined;

  it("takes the setting, then the shipped binary, then the PATH's", () => {
    const shipped = join("/ext", "server", "compmd-lsp");
    expect(serverCommand(" /opt/compmd-lsp ", "/ext", "darwin", () => true, leave)).toBe("/opt/compmd-lsp");
    expect(serverCommand("", "/ext", "darwin", (path) => path === shipped, leave)).toBe(shipped);
    expect(serverCommand("", "/ext", "win32", (path) => path === join("/ext", "server", "compmd-lsp.exe"), leave)).toBe(join("/ext", "server", "compmd-lsp.exe"));
    expect(serverCommand("", "/ext", "linux", () => false, leave)).toBe("compmd-lsp");
  });

  it("makes a shipped binary executable, a .vsix keeping no executable bit, except on Windows", () => {
    const made: string[] = [];
    serverCommand("", "/ext", "linux", () => true, (path) => made.push(path));
    serverCommand("", "/ext", "win32", () => true, (path) => made.push(path));
    serverCommand("/opt/compmd-lsp", "/ext", "darwin", () => true, (path) => made.push(path));
    expect(made).toEqual([join("/ext", "server", "compmd-lsp")]);
  });
});
