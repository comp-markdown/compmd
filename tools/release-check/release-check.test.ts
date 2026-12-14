import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { releaseProblems } from "./release-check.ts";
import { CRATES, EXTENSION_MANIFEST, LOCKFILES, NPM_PACKAGES } from "./release-versions.ts";
import { SPEC_SOURCE, SPEC_VERSION_COPIES } from "./spec-version-copies.ts";

const ROOT = join(import.meta.dirname, "../..");
const readRepository = (file: string) => readFileSync(join(ROOT, file), "utf8");
const repositoryVersion = (JSON.parse(readRepository("npm-packages/render/package.json")) as { version: string }).version;

/** A repository at `version` and spec `spec`, as the check reads one, with `changes` over it. */
function repository(version: string, spec: string, changes: Record<string, string> = {}): (file: string) => string {
  const files: Record<string, string> = {
    [SPEC_SOURCE]: `pub const SPEC_VERSION: &str = "${spec}";`,
    [EXTENSION_MANIFEST]: JSON.stringify({ version: "0.1.5", compmdLsp: version }),
    [LOCKFILES[0]]: `[[package]]\nname = "compmd"\nversion = "${version}"\n\n[[package]]\nname = "serde"\nversion = "1.0.0"\nsource = "registry+https://github.com/rust-lang/crates.io-index"\n`,
    [LOCKFILES[1]]: `[[package]]\nname = "compmd-host"\nversion = "${version}"\n`,
  };
  for (const name of NPM_PACKAGES) {
    files[`npm-packages/${name}/package.json`] = JSON.stringify({ version });
    files[`npm-packages/${name}/README.md`] = `- **${version}:** what changed.\n- **0.9.0:** before.`;
  }
  for (const name of CRATES) {
    const crate = name === "processor" ? "compmd" : `compmd-${name}`;
    files[`crates/${name}/Cargo.toml`] = `[package]\nname = "${crate}"\nversion = "${version}"\n`;
    files[`crates/${name}/README.md`] = "No release notes here.";
  }
  files["crates/tauri/Cargo.toml"] += `\n[dependencies]\ncompmd-host = { path = "../host", version = "${version}", features = ["client"] }\nserde = { version = "1.0.0" }\n`;
  for (const { file } of SPEC_VERSION_COPIES) files[file] = `${files[file] ?? ""}\n"spec": "${spec}" implements version **${spec}** of the implements the spec's version **${spec}** export const SPEC_VERSION = "${spec}";`;
  Object.assign(files, changes);
  return (file) => {
    const text = files[file];
    if (text === undefined) throw new Error(`no ${file}`);
    return text;
  };
}

describe("the release check", () => {
  it("finds nothing in this repository at its own version and spec version", () => {
    assert.deepEqual(releaseProblems(readRepository, repositoryVersion), []);
  });

  it("finds nothing in a repository all at the version", () => {
    assert.deepEqual(releaseProblems(repository("1.2.0", "1.2"), "1.2.0", "1.2"), []);
  });

  it("names every place at the old version at once, and only the workspace's own crates in the lockfiles", () => {
    assert.deepEqual(releaseProblems(repository("1.1.0", "1.1"), "1.2.0", "1.1"), [
      ...NPM_PACKAGES.map((name) => `npm-packages/${name}/package.json is at 1.1.0`),
      ...CRATES.map((name) => `crates/${name}/Cargo.toml is at 1.1.0`),
      "crates/tauri/Cargo.toml:6 depends on compmd-host 1.1.0",
      "Cargo.lock has compmd 1.1.0",
      "crates/tauri/Cargo.lock has compmd-host 1.1.0",
      `${EXTENSION_MANIFEST} pins compmd-lsp 1.1.0 (and the extension's own version takes its next)`,
      ...NPM_PACKAGES.map((name) => `npm-packages/${name}/README.md has no release note for 1.2.0`),
    ]);
  });

  it("names SPEC_VERSION and each copy at the old spec version", () => {
    assert.deepEqual(releaseProblems(repository("1.2.0", "1.1"), "1.2.0", "1.2"), [
      `${SPEC_SOURCE} defines SPEC_VERSION 1.1, not 1.2`,
      ...SPEC_VERSION_COPIES.map(({ file }) => `${file} names spec version 1.1, not 1.2 (compmd::SPEC_VERSION)`),
    ]);
  });

  it("checks the copies against SPEC_VERSION when no spec version is given", () => {
    assert.deepEqual(releaseProblems(repository("1.2.0", "1.2", { "docs/create-pack.md": '"spec": "1.1"' }), "1.2.0"), ["docs/create-pack.md names spec version 1.1, not 1.2 (compmd::SPEC_VERSION)"]);
  });
});
