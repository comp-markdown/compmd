// A pack's demo and pictures, which its `compmd` object may name (the registry companion, *A registry pack*): what a
// site, a playground or the pack index shows of the pack. The publish check finds one that breaks its rules.

import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Manifest } from "./pack.ts";

/** The largest picture the companion allows, in bytes: 200 KB. */
export const MAX_PREVIEW_SIZE = 200_000;

/** The picture's file types the companion allows, by extension. */
const PREVIEW_TYPE = /\.(png|webp|jpe?g)$/i;

/** What `manifest` names: its demo's path, its picture's and its components' pictures, when it names them. */
export function showcaseOf(manifest: Manifest): { demo?: unknown; preview?: unknown; previews?: unknown } {
  const field = manifest.compmd;
  if (typeof field !== "object") return {};
  return { demo: field.demo, preview: field.preview, previews: field.previews };
}

/**
 * What is wrong with the demo and the pictures the pack in `dir` names, each saying what to fix: a path that isn't a
 * file of the pack, or that npm doesn't publish (`published`), a demo that isn't a CompMD document, a picture of
 * another type or larger than the companion allows, and a component's picture for a name the document doesn't export
 * (`exported`, its `export.names`; `*` exports every one). Whether the demo processes is the document check's.
 *
 * @example
 * showcaseProblems("compmd-packs/chart", { compmd: { preview: "chart.gif" } }, new Set(), ["chart"]);
 * // ["package.json's `compmd.preview` is chart.gif: a picture is a PNG, WebP or JPEG file"]
 */
export function showcaseProblems(dir: string, manifest: Manifest, published: ReadonlySet<string>, exported: readonly string[] | "*"): string[] {
  const { demo, preview, previews } = showcaseOf(manifest);
  const problems: string[] = [];
  /** The published file of the pack `path` names, by its path in the pack; or, when it names none, why. */
  const fileOf = (key: string, path: unknown): { file: string } | { problem: string } => {
    if (typeof path !== "string" || path === "") return { problem: `package.json's \`compmd.${key}\` is ${JSON.stringify(path)}: give a path in the pack` };
    const file = path.replace(/^\.\//, "");
    if (!existsSync(join(dir, ...file.split("/")))) return { problem: `package.json's \`compmd.${key}\` is ${path}, which isn't there: add it, or fix the path` };
    if (!published.has(file)) return { problem: `package.json's \`compmd.${key}\` is ${path}, which package.json's \`files\` doesn't publish` };
    return { file };
  };
  /** What is wrong with the picture `key` names, if anything. */
  const pictureProblem = (key: string, path: unknown): string | undefined => {
    const found = fileOf(key, path);
    if ("problem" in found) return found.problem;
    if (!PREVIEW_TYPE.test(found.file)) return `package.json's \`compmd.${key}\` is ${found.file}: a picture is a PNG, WebP or JPEG file`;
    if (statSync(join(dir, ...found.file.split("/"))).size > MAX_PREVIEW_SIZE) return `package.json's \`compmd.${key}\`, ${found.file}, is larger than 200 KB: tools show none`;
    return undefined;
  };
  if (demo !== undefined) {
    const found = fileOf("demo", demo);
    if ("problem" in found) problems.push(found.problem);
    else if (!found.file.endsWith(".comp.md")) problems.push(`package.json's \`compmd.demo\` is ${found.file}: a demo is a CompMD document, \`.comp.md\``);
  }
  const pictures: [string, unknown][] = preview === undefined ? [] : [["preview", preview]];
  if (previews !== undefined) {
    if (typeof previews !== "object" || previews === null || Array.isArray(previews)) problems.push(`package.json's \`compmd.previews\` is ${JSON.stringify(previews)}: give each component's name to its picture's path`);
    else
      for (const [name, path] of Object.entries(previews)) {
        if (exported !== "*" && !exported.includes(name)) problems.push(`package.json's \`compmd.previews\` names ${name}, which the document doesn't export: tools show none`);
        else pictures.push([`previews.${name}`, path]);
      }
  }
  for (const [key, path] of pictures) {
    const problem = pictureProblem(key, path);
    if (problem !== undefined) problems.push(problem);
  }
  return problems;
}

/** The warning for a pack whose `manifest` names no picture, which the pack index won't list; or none. */
export function missingPreview(manifest: Manifest): string | undefined {
  if (showcaseOf(manifest).preview !== undefined) return undefined;
  return "package.json's `compmd` names no `preview`: the pack index lists no pack without a picture of it (a PNG, WebP or JPEG of its components, drawn)";
}

/** The demo's path in the pack, when it names a CompMD document. */
export function demoOf(manifest: Manifest): string | undefined {
  const { demo } = showcaseOf(manifest);
  return typeof demo === "string" && demo.endsWith(".comp.md") ? demo.replace(/^\.\//, "") : undefined;
}
