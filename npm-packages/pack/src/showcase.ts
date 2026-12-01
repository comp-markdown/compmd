// A pack's demo and picture, which its `compmd` object may name (the registry companion, *A registry pack*): what a
// site, a playground or the pack index shows of the pack. The publish check finds one that breaks its rules.

import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Manifest } from "./pack.ts";

/** The largest picture the companion allows, in bytes: 200 KB. */
export const MAX_PREVIEW_SIZE = 200_000;

/** The picture's file types the companion allows, by extension. */
const PREVIEW_TYPE = /\.(png|webp|jpe?g)$/i;

/** What `manifest` names: its demo's path and its picture's, when it names them. */
export function showcaseOf(manifest: Manifest): { demo?: unknown; preview?: unknown } {
  const field = manifest.compmd;
  if (typeof field !== "object") return {};
  return { demo: field.demo, preview: field.preview };
}

/**
 * What is wrong with the demo and the picture the pack in `dir` names, each saying what to fix: a path that isn't a
 * file of the pack, or that npm doesn't publish (`published`), a demo that isn't a CompMD document, and a picture of
 * another type or larger than the companion allows. Whether the demo processes is the document check's.
 *
 * @example
 * showcaseProblems("compmd-packs/chart", { compmd: { preview: "chart.gif" } }, new Set());
 * // ["package.json's `compmd.preview` is chart.gif: a picture is a PNG, WebP or JPEG file"]
 */
export function showcaseProblems(dir: string, manifest: Manifest, published: ReadonlySet<string>): string[] {
  const { demo, preview } = showcaseOf(manifest);
  const problems: string[] = [];
  /** The published file of the pack `path` names, by its path in the pack; or, when it names none, why. */
  const fileOf = (key: string, path: unknown): { file: string } | { problem: string } => {
    if (typeof path !== "string" || path === "") return { problem: `package.json's \`compmd.${key}\` is ${JSON.stringify(path)}: give a path in the pack` };
    const file = path.replace(/^\.\//, "");
    if (!existsSync(join(dir, ...file.split("/")))) return { problem: `package.json's \`compmd.${key}\` is ${path}, which isn't there: add it, or fix the path` };
    if (!published.has(file)) return { problem: `package.json's \`compmd.${key}\` is ${path}, which package.json's \`files\` doesn't publish` };
    return { file };
  };
  if (demo !== undefined) {
    const found = fileOf("demo", demo);
    if ("problem" in found) problems.push(found.problem);
    else if (!found.file.endsWith(".comp.md")) problems.push(`package.json's \`compmd.demo\` is ${found.file}: a demo is a CompMD document, \`.comp.md\``);
  }
  if (preview !== undefined) {
    const found = fileOf("preview", preview);
    if ("problem" in found) problems.push(found.problem);
    else if (!PREVIEW_TYPE.test(found.file)) problems.push(`package.json's \`compmd.preview\` is ${found.file}: a picture is a PNG, WebP or JPEG file`);
    else if (statSync(join(dir, ...found.file.split("/"))).size > MAX_PREVIEW_SIZE) problems.push(`package.json's \`compmd.preview\`, ${found.file}, is larger than 200 KB: tools show none`);
  }
  return problems;
}

/** The demo's path in the pack, when it names a CompMD document. */
export function demoOf(manifest: Manifest): string | undefined {
  const { demo } = showcaseOf(manifest);
  return typeof demo === "string" && demo.endsWith(".comp.md") ? demo.replace(/^\.\//, "") : undefined;
}
