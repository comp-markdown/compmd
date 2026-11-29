import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { publishArgs, trustArgs } from "./pack-placeholders.ts";
import { cargoPublishArgs, releasePlaceholders, type Steps } from "./release-placeholders.ts";

/** Steps that record what they were asked, with the registries having `published`. */
function stubs(published: readonly string[]) {
  const done: string[] = [];
  const log: string[] = [];
  const written: Record<string, string>[] = [];
  const steps: Steps = {
    hasPackage: (name) => Promise.resolve(published.includes(name)),
    hasCrate: (name) => Promise.resolve(published.includes(name)),
    license: (path) => `the licence in ${path}\n`,
    write(files) {
      written.push(files);
      return `/tmp/placeholder-${String(written.length)}`;
    },
    npm: (args) => {
      done.push(`npm ${args.join(" ")}`);
    },
    cargo: (args, folder) => {
      done.push(`cargo ${args.join(" ")} in ${folder}`);
    },
    pause: () => {
      done.push("pause");
      return Promise.resolve();
    },
    log: (line) => {
      log.push(line);
    },
  };
  return { steps, done, log, written };
}

describe("cargo make release-placeholders", () => {
  it("publishes an npm package's placeholder and sets its publisher to release.yml, and a crate's with cargo", async () => {
    const { steps, done, log, written } = stubs(["@compmd/lsp-linux-x64", "compmd-project"]);
    const names = ["@compmd/lsp", "@compmd/lsp-linux-x64", "@compmd/lsp-darwin-arm64", "compmd-project", "compmd-lsp"];
    assert.equal(await releasePlaceholders(names, { dryRun: false }, steps), 0);
    assert.deepEqual(done, [
      `npm ${publishArgs("/tmp/placeholder-1").join(" ")}`,
      "pause",
      `npm ${trustArgs("@compmd/lsp", "release.yml").join(" ")}`,
      "pause",
      `npm ${publishArgs("/tmp/placeholder-2").join(" ")}`,
      "pause",
      `npm ${trustArgs("@compmd/lsp-darwin-arm64", "release.yml").join(" ")}`,
      `cargo ${cargoPublishArgs.join(" ")} in /tmp/placeholder-3`,
    ]);
    assert.equal(written[2]?.["src/lib.rs"]?.startsWith("//!"), true, "the crate's files");
    assert.equal(written[0]?.LICENSE, "the licence in LICENSE-CODE\n");
    assert.deepEqual(
      log.filter((line) => line.startsWith("compmd-lsp: ")),
      [
        "compmd-lsp: 0.0.0 published on crates.io",
        "compmd-lsp: set its trusted publisher on https://crates.io/crates/compmd-lsp/settings, Trusted Publishing, GitHub: the owner comp-markdown, the repository compmd, the workflow release.yml, the environment crates-io",
      ],
    );
    assert.ok(log.includes("@compmd/lsp-linux-x64: npm has it already, left as it is"));
    assert.ok(log.includes("compmd-project: crates.io has it already, left as it is"));
    assert.match(log.at(-1) ?? "", /within 2 days/);
  });

  it("publishes the grammars' placeholders, their publisher the grammars' repository's release.yml", async () => {
    const { steps, done, log, written } = stubs([]);
    assert.equal(await releasePlaceholders(["tree-sitter-compmd", "@compmd/lezer"], { dryRun: false }, steps), 0);
    assert.deepEqual(done, [
      `npm ${publishArgs("/tmp/placeholder-1").join(" ")}`,
      "pause",
      `npm ${trustArgs("tree-sitter-compmd", "release.yml", "comp-markdown/compmd-grammars").join(" ")}`,
      `cargo ${cargoPublishArgs.join(" ")} in /tmp/placeholder-2`,
      "pause",
      `npm ${publishArgs("/tmp/placeholder-3").join(" ")}`,
      "pause",
      `npm ${trustArgs("@compmd/lezer", "release.yml", "comp-markdown/compmd-grammars").join(" ")}`,
    ]);
    const manifest = JSON.parse(written[0]?.["package.json"] ?? "") as Record<string, unknown>;
    assert.deepEqual(manifest.repository, { type: "git", url: "git+https://github.com/comp-markdown/compmd-grammars.git", directory: "tree-sitter" });
    assert.equal(written[0]?.LICENSE, "the licence in grammars/compmd-grammars/LICENSE\n");
    assert.match(written[1]?.["Cargo.toml"] ?? "", /\nrepository = "https:\/\/github.com\/comp-markdown\/compmd-grammars"\n/);
    assert.ok(
      log.includes(
        "tree-sitter-compmd: set its trusted publisher on https://crates.io/crates/tree-sitter-compmd/settings, Trusted Publishing, GitHub: the owner comp-markdown, the repository compmd-grammars, the workflow release.yml, the environment crates-io",
      ),
    );
  });

  it("with --dry-run, says what it would run, and does nothing", async () => {
    const { steps, done, log, written } = stubs([]);
    assert.equal(await releasePlaceholders(["@compmd/lsp", "compmd-lsp"], { dryRun: true }, steps), 0);
    assert.deepEqual(done, []);
    assert.deepEqual(written, []);
    assert.deepEqual(log, [
      "@compmd/lsp: would publish 0.0.0 on npm (package.json, README.md, LICENSE), then set its trusted publisher:",
      "  npx --yes npm@11.21.1 publish <a new folder> --access public",
      "  npx --yes npm@11.21.1 trust github @compmd/lsp --file release.yml --repository comp-markdown/compmd --allow-stage-publish --yes",
      "compmd-lsp: would publish 0.0.0 on crates.io (Cargo.toml, src/lib.rs, README.md, LICENSE) from a new folder: cargo publish --allow-dirty",
      "  then set its trusted publisher on https://crates.io/crates/compmd-lsp/settings, Trusted Publishing, GitHub: the owner comp-markdown, the repository compmd, the workflow release.yml, the environment crates-io",
    ]);
  });

  it("says nothing of 2 days when the registries had them all", async () => {
    const { steps, log } = stubs(["@compmd/lsp"]);
    assert.equal(await releasePlaceholders(["@compmd/lsp"], { dryRun: false }, steps), 0);
    assert.doesNotMatch(log.join("\n"), /2 days/);
  });

  it("does nothing for a name that is no package of the implementation's or the grammars', or none", async () => {
    for (const names of [["@compmd/lsp", "@comp-markdown/card"], ["lsp"], ["tree-sitter-cel"], []]) {
      const { steps, done } = stubs([]);
      assert.equal(await releasePlaceholders(names, { dryRun: false }, steps), 2);
      assert.deepEqual(done, []);
    }
  });

  it("stops at a failure, the names before it done", async () => {
    const { steps, done } = stubs([]);
    steps.cargo = () => {
      throw new Error("cargo failed");
    };
    await assert.rejects(releasePlaceholders(["@compmd/lsp", "compmd-lsp", "compmd-project"], { dryRun: false }, steps), /cargo failed/);
    assert.equal(done.length, 3, "the npm package's publish, pause and trust");
  });
});
