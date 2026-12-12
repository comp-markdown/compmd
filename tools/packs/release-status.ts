// `cargo make release-status` (RELEASING.md, *What waits for a release*): what each of CompMD's released artifacts
// has that its last release doesn't. For CompMD itself, the grammars and the VS Code extension, the commits since the
// artifact's last tag that touch its files; for the packs, the versions in `compmd-packs/versions.json` npm doesn't
// have. Run when a sprint closes, and before saying nothing waits.
//
//   node tools/packs/release-status.ts

import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { versionsOf } from "./registry.ts";
import { unreleased, type Release } from "./unreleased.ts";
import { readPacks } from "./versions.ts";

/** An artifact released by tags: where its repository is, its tags' pattern, and the paths its releases ship. */
export interface TaggedArtifact {
  name: string;
  /** The repository, relative to this one's root: `.`, or a submodule's folder. */
  repository: string;
  /** Its release tags, as `git describe --match` takes them. */
  tags: string;
  /** What its releases ship, in that repository; a commit touching none of them isn't the artifact's. */
  paths: readonly string[];
}

/** CompMD itself: the npm packages and the crates, released together. */
export const COMPMD: TaggedArtifact = { name: "CompMD (the npm packages and the crates)", repository: ".", tags: "v[0-9]*", paths: ["crates", "npm-packages"] };

/** The artifacts released by tags (RELEASING.md); the packs are released by version, from `versions.json`. */
export const TAGGED_ARTIFACTS: readonly TaggedArtifact[] = [
  COMPMD,
  { name: "the grammars (compmd-grammars)", repository: "grammars/compmd-grammars", tags: "v[0-9]*", paths: ["."] },
  { name: "the VS Code extension", repository: ".", tags: "vscode-v*", paths: ["editors/vscode"] },
];

/** What an artifact has that its last release doesn't: its last tag (none before a first release) and the commits since. */
export interface ArtifactBacklog {
  name: string;
  tag: string | undefined;
  /** `git log --oneline`'s lines, newest first. */
  commits: readonly string[];
}

/** Runs git in a repository: its arguments, and its output trimmed; it throws when git fails. */
export type Git = (repository: string, ...args: string[]) => string;

/** `artifact`'s backlog, through `git`. */
export function backlogOf(artifact: TaggedArtifact, git: Git): ArtifactBacklog {
  let tag: string | undefined;
  try {
    tag = git(artifact.repository, "describe", "--tags", "--abbrev=0", "--match", artifact.tags, "HEAD");
  } catch {
    tag = undefined;
  }
  const range = tag === undefined ? "HEAD" : `${tag}..HEAD`;
  const log = git(artifact.repository, "log", "--oneline", range, "--", ...artifact.paths);
  return { name: artifact.name, tag, commits: log === "" ? [] : log.split("\n") };
}

/** Since when a backlog's commits are: `since v0.20.0`, or `with no release yet`. */
export const sinceOf = (tag: string | undefined): string => (tag === undefined ? "with no release yet" : `since ${tag}`);

/**
 * The report's lines: each artifact with what waits for its release, then the packs.
 *
 * @example
 * reportLines([{ name: "the grammars", tag: "v0.5.0", commits: [] }], []);
 * // ["the grammars: nothing since v0.5.0", "the packs: npm has every version in versions.json"]
 */
export function reportLines(backlogs: readonly ArtifactBacklog[], packs: readonly Release[]): string[] {
  const lines: string[] = [];
  for (const { name, tag, commits } of backlogs) {
    const since = sinceOf(tag);
    if (commits.length === 0) lines.push(`${name}: nothing ${since}`);
    else lines.push(`${name}: ${String(commits.length)} commit${commits.length === 1 ? "" : "s"} ${since}, to release`, ...commits.map((commit) => `  ${commit}`));
  }
  if (packs.length === 0) lines.push("the packs: npm has every version in versions.json");
  else lines.push(`the packs: ${String(packs.length)} version${packs.length === 1 ? "" : "s"} npm doesn't have, to release`, ...packs.map((pack) => `  ${pack.name} ${pack.version}`));
  return lines;
}

if (import.meta.main) {
  const root = join(import.meta.dirname, "../..");
  const git: Git = (repository, ...args) => execFileSync("git", args, { cwd: join(root, repository), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  try {
    const packs = await unreleased(readPacks(root).versions, async (name, version) => (await versionsOf(name)).includes(version));
    for (const line of reportLines(TAGGED_ARTIFACTS.map((artifact) => backlogOf(artifact, git)), packs)) console.log(line);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
