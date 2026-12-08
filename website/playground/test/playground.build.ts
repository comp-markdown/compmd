// Builds the playground's two builds and packs the Mermaid pack, once before the page tests (`playground.setup.ts` runs
// this script in Node).
import { execFileSync } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { build } from "vite";
import { OUT, playgroundConfig, TARBALLS } from "./site-config.ts";

await rm(OUT, { recursive: true, force: true });
await mkdir(TARBALLS, { recursive: true });
execFileSync("pnpm", ["pack", "--pack-destination", TARBALLS], { cwd: join(import.meta.dirname, "../../../compmd-packs/mermaid"), stdio: "pipe" });
await Promise.all([build(playgroundConfig("playground")), build(playgroundConfig("npm"))]);
