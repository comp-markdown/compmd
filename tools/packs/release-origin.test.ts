import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isImplementationPackage, originsOf } from "./release-origin.ts";

describe("where a package is released from", () => {
  it("is this repository for an @compmd/ package, in its folder, the language server's platform packages in its", () => {
    assert.deepEqual(originsOf("@compmd/lsp-win32-arm64"), [
      {
        registry: "npm",
        name: "@compmd/lsp-win32-arm64",
        repository: "comp-markdown/compmd",
        workflow: "release.yml",
        directory: "npm-packages/lsp",
        keywords: ["compmd"],
        license: "LICENSE-CODE",
      },
    ]);
    assert.equal(originsOf("@compmd/blog")[0]?.directory, "npm-packages/blog");
  });

  it("is this repository for a compmd crate, in its folder", () => {
    assert.deepEqual(
      originsOf("compmd").map(({ registry, repository, directory }) => ({ registry, repository, directory })),
      [{ registry: "crates.io", repository: "comp-markdown/compmd", directory: "crates/processor" }],
    );
  });

  it("is the grammars' repository for tree-sitter-compmd, on npm and crates.io, @compmd/lezer and @compmd/textmate", () => {
    const grammar = (name: string) => originsOf(name).map(({ registry, repository, workflow, directory, license }) => ({ registry, repository, workflow, directory, license }));
    const grammars = { repository: "comp-markdown/compmd-grammars", workflow: "release.yml", license: "grammars/compmd-grammars/LICENSE" };
    assert.deepEqual(grammar("tree-sitter-compmd"), [
      { registry: "npm", directory: "tree-sitter", ...grammars },
      { registry: "crates.io", directory: "tree-sitter", ...grammars },
    ]);
    assert.deepEqual(grammar("@compmd/lezer"), [{ registry: "npm", directory: "lezer", ...grammars }]);
    assert.deepEqual(grammar("@compmd/textmate"), [{ registry: "npm", directory: "textmate", ...grammars }]);
  });

  it("is nowhere for any other name", () => {
    for (const name of ["@comp-markdown/card", "lsp", "tree-sitter-cel", ""]) assert.deepEqual(originsOf(name), [], name);
  });
});

describe("an implementation package's name", () => {
  it("is @compmd/ and lowercase words", () => {
    assert.equal(isImplementationPackage("@compmd/lsp-darwin-x64"), true);
    for (const name of ["@comp-markdown/card", "@compmd/", "@compmd/Lsp", "compmd-lsp"]) assert.equal(isImplementationPackage(name), false, name);
  });
});
