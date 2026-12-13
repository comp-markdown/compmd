// Builds the conformance page, once before the page test (`conformance.setup.ts` runs this script in Node).
import { rm } from "node:fs/promises";
import { build } from "vite";
import { conformanceConfig, OUT } from "./site-config.ts";

await rm(OUT, { recursive: true, force: true });
await build(conformanceConfig());
