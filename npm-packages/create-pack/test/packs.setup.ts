// The packs of `packs.ts`, written, checked and built once before the pack tests: each passes its own type check and
// tests as written, before anything is built.
import { execFileSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { TestProject } from "vitest/node";
import { createPack } from "../src/create.ts";
import { createWrappedPack } from "../src/wrap.ts";
import { compmdPack, LIBRARY, OUT, PACKS, SHARING, WRAPPED } from "./packs.ts";

declare module "vitest" {
  export interface ProvidedContext {
    /** What `createWrappedPack` said of the npm package's props. */
    wrapNotes: string[];
  }
}

const TSC = join(import.meta.dirname, "../node_modules/.bin/tsc");

/** Writes `files` under `folder`, by `/`-separated path. */
async function write(folder: string, files: Record<string, string | object>): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    const file = join(folder, ...path.split("/"));
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, typeof content === "string" ? content : JSON.stringify(content));
  }
}

/** Type-checks, tests and builds the pack in `folder`, as its author would. */
function checkAndBuild(folder: string): void {
  execFileSync(TSC, ["--noEmit"], { cwd: folder, stdio: "pipe" });
  compmdPack(folder, "test");
  compmdPack(folder, "build");
}

/** The library pack, and the pack that shares it. */
async function libraryPacks(): Promise<void> {
  await createPack(LIBRARY);
  // The library it wraps, as `npm install` would put it: it uses React, and loads a part of itself on demand.
  await write(LIBRARY.folder, {
    "node_modules/tiny-lib/package.json": { name: "tiny-lib", version: "2.3.4", type: "module", exports: "./index.js" },
    "node_modules/tiny-lib/index.js": 'import { useState } from "react";\nexport const answer = 42;\nexport const state = useState;\nexport const later = async () => (await import("./later.js")).value;\n',
    "node_modules/tiny-lib/later.js": 'export const value = "later";\n',
    "node_modules/react/package.json": { name: "react", version: "19.3.0" },
  });
  compmdPack(LIBRARY.folder, "build");
  await createPack(SHARING);
  const manifest = join(SHARING.folder, "package.json");
  writeFileSync(manifest, JSON.stringify({ ...(JSON.parse(readFileSync(manifest, "utf8")) as object), peerDependencies: { "@kit/tiny": "^2.3" } }));
  const source = join(SHARING.folder, "src/gauge.ts");
  writeFileSync(source, `import { answer } from "@kit/tiny";\nexport const shared = answer;\n${readFileSync(source, "utf8")}`);
  compmdPack(SHARING.folder, "build");
}

export default async function setup(project: TestProject): Promise<void> {
  await rm(OUT, { recursive: true, force: true });
  for (const { created } of PACKS) {
    await createPack(created);
    checkAndBuild(created.folder);
  }
  // The packages it installs are this package's own, which the pack, in its folder, finds as installed.
  const { notes } = await createWrappedPack({ ...WRAPPED.created, install: () => undefined });
  checkAndBuild(WRAPPED.created.folder);
  await libraryPacks();
  project.provide("wrapNotes", notes);
}
