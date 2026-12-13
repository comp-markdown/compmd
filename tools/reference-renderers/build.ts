// The CommonMark and GFM reference renderers, cmark and cmark-gfm, at the releases `renderers.json` pins, built from
// their source archives with CMake, as each project builds itself (docs/degradation-conformance.md). The conformance
// check of spec §14 runs them on every document of the set. `cargo make reference-renderers` runs this: it does nothing
// for a renderer already built, so only a first build needs a network, CMake and a C compiler.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** A reference renderer as `renderers.json` pins it. */
export interface Renderer {
  name: string;
  version: string;
  archive: string;
  sha256: string;
  /** CMake's options: no shared library and no tests, so the program stands alone. */
  cmake: string[];
  /** What the check runs it with, the input file after them. */
  args: string[];
}

/** The renderers, relative to the repository. */
export const RENDERERS_FILE = "tools/reference-renderers/renderers.json";

/** Where `renderer` is installed, relative to the repository: its program is in `bin/` there. */
export function installDir(renderer: Renderer): string {
  return join("target/reference-renderers", `${renderer.name}-${renderer.version}`);
}

/**
 * What is wrong with an archive of `bytes` for `renderer`: nothing, or the message saying so.
 *
 * @example
 * archiveError(renderer, Buffer.from("not it")); // "cmark 0.31.2: the archive's SHA-256 is …, not the pinned …"
 */
export function archiveError(renderer: Renderer, bytes: Uint8Array): string | undefined {
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (sha256 === renderer.sha256) return undefined;
  return `${renderer.name} ${renderer.version}: the archive's SHA-256 is ${sha256}, not the pinned ${renderer.sha256} (${RENDERERS_FILE})`;
}

/** Runs `command` with `args`, its output shown; throws when it fails. */
function run(command: string, args: string[]): void {
  const done = spawnSync(command, args, { stdio: "inherit" });
  if (done.error !== undefined) throw new Error(`${command}: ${done.error.message}`);
  if (done.status !== 0) throw new Error(`${command} ${args.join(" ")} failed with ${String(done.status)}`);
}

/** Downloads, checks, builds and installs `renderer` under `root`, unless its program is there already. */
async function build(root: string, renderer: Renderer): Promise<void> {
  const dest = join(root, installDir(renderer));
  if (existsSync(join(dest, "bin", renderer.name))) return;
  console.log(`${renderer.name} ${renderer.version}: building into ${installDir(renderer)}`);
  const response = await fetch(renderer.archive);
  if (!response.ok) throw new Error(`${renderer.archive}: ${String(response.status)}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const problem = archiveError(renderer, bytes);
  if (problem !== undefined) throw new Error(problem);
  const work = mkdtempSync(join(tmpdir(), `${renderer.name}-`));
  try {
    writeFileSync(join(work, "source.tar.gz"), bytes);
    mkdirSync(join(work, "source"));
    run("tar", ["-xzf", join(work, "source.tar.gz"), "-C", join(work, "source"), "--strip-components=1"]);
    run("cmake", ["-S", join(work, "source"), "-B", join(work, "build"), "-DCMAKE_BUILD_TYPE=Release", `-DCMAKE_INSTALL_PREFIX=${dest}`, ...renderer.cmake]);
    run("cmake", ["--build", join(work, "build")]);
    run("cmake", ["--install", join(work, "build")]);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** `cargo make reference-renderers`: builds each renderer not built yet. */
export async function buildAll(root: string): Promise<number> {
  const renderers = JSON.parse(readFileSync(join(root, RENDERERS_FILE), "utf8")) as Renderer[];
  try {
    for (const renderer of renderers) await build(root, renderer);
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error("The reference renderers need CMake and a C compiler (docs/degradation-conformance.md).");
    return 1;
  }
}

if (import.meta.main) process.exitCode = await buildAll(join(import.meta.dirname, "../.."));
