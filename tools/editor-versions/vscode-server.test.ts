import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { serverPinError } from "./vscode-server.ts";

describe("the VS Code extension's language server", () => {
  it("passes when it is the language server's version", () => {
    assert.equal(serverPinError("0.17.0", "0.17.0"), undefined);
  });

  it("fails on an older one, naming both and what to do", () => {
    assert.equal(
      serverPinError("0.16.1", "0.17.0"),
      "editors/vscode/package.json pins compmd-lsp 0.16.1, but crates/lsp/Cargo.toml is 0.17.0: set compmdLsp to 0.17.0 and the extension's version to its next, and release the extension once 0.17.0 is out (RELEASING.md, *The VS Code extension*)",
    );
  });

  it("fails when either version is missing", () => {
    assert.equal(serverPinError(undefined, "0.17.0"), "editors/vscode/package.json has no compmdLsp");
    assert.equal(serverPinError("0.17.0", undefined), "crates/lsp/Cargo.toml has no version");
  });
});
