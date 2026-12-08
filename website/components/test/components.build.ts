// Builds the Components page and packs the Mermaid pack, once before the page test (`components.setup.ts` runs this
// script in Node).
import { execFileSync } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { build } from "vite";
import { componentsConfig, OUT } from "./site-config.ts";

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
execFileSync("pnpm", ["pack", "--pack-destination", OUT], { cwd: join(import.meta.dirname, "../../../compmd-packs/mermaid"), stdio: "pipe" });
await build(componentsConfig());
