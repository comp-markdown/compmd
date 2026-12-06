// The Zed extension, checked without Zed (`cargo make zed-check`): Zed builds an extension and compiles its queries
// itself, and has no headless mode, so this does what it would, then compares. The Rust part's tests; its WebAssembly
// build for `wasm32-wasip2`, as Zed builds it; and each query compiled against its grammar by the tree-sitter CLI, on a
// sample document, with the captures CompMD's spans must get. `cargo make zed-interactive` tries it in Zed itself.
//
//   node test/check.ts <compmd-grammars' tree-sitter folder>

import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const [grammars] = process.argv.slice(2);
if (grammars === undefined) {
  console.error("usage: node test/check.ts <compmd-grammars' tree-sitter folder>");
  process.exit(2);
}

const extension = join(import.meta.dirname, "..");
const manifest = join(extension, "Cargo.toml");
const treeSitter = join(resolve(grammars), "node_modules", ".bin", "tree-sitter");
const failures: string[] = [];

const run = (command: string, args: string[]): string => execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

run("cargo", ["test", "--manifest-path", manifest]);
console.log("✓ the release's names and sums");
run("cargo", ["build", "--release", "--target", "wasm32-wasip2", "--manifest-path", manifest]);
console.log("✓ the WebAssembly build, as Zed builds it");

const sample = join(mkdtempSync(join(tmpdir(), "compmd-zed-")), "notes.comp.md");
writeFileSync(
  sample,
  '---\nmd:\n  version: 1\n---\n\n# Harbour notes\n\n::: card {title="Setup {{md.doc.title}}" .wide md:gap=l tone=(1 + 2)}\nRun :badge[beta]{tone=info} and see [[Home|start]].\n::: /card\n\n```compmd component=card signature\nparams:\n  title: string\n---\n```\n\n```compmd function=depth\nparams:\n  level: number\nreturns: number\n---\nlevel * 2.0\n```\n',
);

/** Each query, its grammar, and captures it must give: a span's text and its capture. */
const QUERIES: [query: string, grammar: string, wanted: [text: string, capture: string][]][] = [
  ["compmd/highlights.scm", "compmd", [["card", "tag"], ["title", "attribute"], ["md.doc.title", "variable"], [":::", "punctuation.special"], ["depth", "function"]]],
  ["compmd/injections.scm", "compmd", [["1 + 2", "injection.content"]]],
  ["compmd/outline.scm", "compmd", [["Harbour notes", "name"], ["card", "name"]]],
  ["compmd/brackets.scm", "compmd", [["{", "open"]]],
  ["compmd-inline/highlights.scm", "compmd-inline", [["badge", "tag"], ["Home", "link_uri"], ["start", "link_text"]]],
  ["compmd-inline/injections.scm", "compmd-inline", []],
  ["cel/highlights.scm", "cel", [["1", "number"]]],
];

for (const [query, grammar, wanted] of QUERIES) {
  let output: string;
  try {
    output = run(treeSitter, ["query", "--grammar-path", join(resolve(grammars), grammar), join(extension, "languages", query), sample]);
  } catch (error) {
    failures.push(`${query} doesn't compile against ${grammar}: ${(error as { stderr?: string }).stderr ?? String(error)}`);
    continue;
  }
  for (const [text, capture] of wanted) {
    const found = output.split("\n").some((line) => line.includes(`${capture}, start:`) && line.endsWith(`text: \`${text}\``));
    if (!found) failures.push(`${query}: ${JSON.stringify(text)} isn't captured as @${capture}`);
  }
}

for (const failure of failures) console.error(`✗ ${failure}`);
if (failures.length === 0) console.log(`✓ the ${String(QUERIES.length)} queries compile against their grammars, with CompMD's captures`);
process.exitCode = failures.length > 0 ? 1 : 0;
