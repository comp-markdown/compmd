// Zed on a workspace for trying the extension by hand (`cargo make zed-interactive`): a sample document and the local
// compmd-lsp named in the workspace's `.zed/settings.json`, so Zed runs it rather than download a release. Zed installs
// a dev extension only from its own window, once: `zed: install dev extension`, then this repository's `editors/zed`.
//
//   node test/interactive.ts <compmd-lsp>

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const [server] = process.argv.slice(2);
if (server === undefined) {
  console.error("usage: node test/interactive.ts <compmd-lsp>");
  process.exit(2);
}

const work = join(mkdtempSync(join(tmpdir(), "compmd-zed-")), "work");
mkdirSync(join(work, ".zed"), { recursive: true });
writeFileSync(join(work, ".zed", "settings.json"), JSON.stringify({ lsp: { "compmd-lsp": { binary: { path: resolve(server), arguments: ["--stdio"] } } } }, null, 2));
writeFileSync(
  join(work, "notes.comp.md"),
  '---\nmd:\n  version: 1\n---\n\n# Harbour notes\n\n::: card {title="Setup {{md.doc.title}}" .wide md:gap=l tone=(1 + 2)}\nRun :badge[beta]{tone=info} and see [[Home|start]].\n::: /card\n\n:: missing[A component no import gives]\n',
);
writeFileSync(join(work, "tides.md"), "# Tides\n\n| Day | High |\n|---|---|\n| Monday | 06:10 |\n\nBack to [the notes](notes.comp.md#harbour-notes) and [nowhere](#gone).\n\n::: stays text\n");

const extension = join(import.meta.dirname, "..");
console.log(`Zed on ${work}, with notes.comp.md.

Once, if the extension isn't installed: the command palette, \`zed: install dev extension\`, and choose
${extension}. Zed builds it (with Rust's wasm32-wasip2 target) and fetches the grammars.

Then, in notes.comp.md:
  - the status bar names the language CompMD, and \`card\`, \`title\`, \`{{md.doc.title}}\` and \`badge\` have their colours;
  - \`missing\` is underlined: the server's diagnostic, from the local compmd-lsp;
  - hover \`card\` for its documentation; the outline (\`outline: toggle\`) lists the heading and \`card\`;
  - the code actions (\`editor: toggle code actions\`) offer *Open preview*, which opens the document in the browser.

And in tides.md, a Markdown file:
  - the status bar names Markdown; \`::: stays text\` has no diagnostic;
  - \`#gone\` is underlined (a broken link), and go to definition on the notes' link opens its heading;
  - \`editor: format\` aligns the table; the code actions offer the table's and *Read as CompMD*.
`);
spawnSync("zed", [work, join(work, "notes.comp.md")], { stdio: "inherit" });
