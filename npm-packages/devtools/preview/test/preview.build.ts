// Builds the preview page as a site, once before its test (`preview.setup.ts` runs this script in Node).
import { rm } from "node:fs/promises";
import { build } from "vite";
import { OUT, siteConfig } from "./site-config.ts";

await rm(OUT, { recursive: true, force: true });
await build(siteConfig(0));
