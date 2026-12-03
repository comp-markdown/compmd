// Builds the extension into `dist/` and `syntaxes/`: the client bundled with its dependencies by Vite (VS Code's own
// `vscode` and Node's modules left out), Oniguruma's WebAssembly beside it, and CompMD's TextMate grammar from
// compmd-grammars, which this repository has as a submodule (`grammars/compmd-grammars/textmate/`).
//
//   node scripts/build.ts

import { copyFileSync, mkdirSync } from "node:fs";
import { builtinModules, createRequire } from "node:module";
import { join } from "node:path";
import { build } from "vite";

const root = join(import.meta.dirname, "..");
const grammar = join(root, "..", "..", "grammars", "compmd-grammars", "textmate", "compmd.tmLanguage.json");

await build({
  root,
  logLevel: "warn",
  configFile: false,
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "node20",
    minify: true,
    ssr: join(root, "src", "extension.ts"),
    rollupOptions: { external: ["vscode", ...builtinModules, ...builtinModules.map((name) => `node:${name}`)], output: { format: "cjs", entryFileNames: "extension.cjs" } },
  },
  ssr: { noExternal: true },
});
mkdirSync(join(root, "syntaxes"), { recursive: true });
copyFileSync(grammar, join(root, "syntaxes", "compmd.tmLanguage.json"));
copyFileSync(createRequire(import.meta.url).resolve("vscode-oniguruma/release/onig.wasm"), join(root, "dist", "onig.wasm"));
console.log("built dist/extension.cjs, dist/onig.wasm and syntaxes/compmd.tmLanguage.json");
