// A blog made as the music post says (website/blog/posts/compmd-for-music.comp.md): the music packs installed, the
// library packs they need installed beside them as npm installs peers, and no `compmd.config.json`. A real build, with
// the repository's built packs, so not a unit test.

import { mkdir, rm, symlink } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { buildSite } from "./build.ts";
import { BLOG, post, writeBlog } from "./test-blog.ts";

const PACKS = fileURLToPath(new URL("../../../compmd-packs/", import.meta.url));
const OUT = fileURLToPath(new URL("../test/.out/", import.meta.url));

/** The music post's Silent Night, as a reader pastes it. */
const SILENT_NIGHT = post(
  { title: "Silent Night", date: "2026-12-11", summary: "The carol, in B♭.", tags: ["carols"], md: { import: [{ from: "@comp-markdown/chord@0", names: ["chord"] }, { from: "@comp-markdown/chord-sheet@0", names: ["chord-sheet"] }] } },
  "::: row {gap=m}\n:: chord[B flat: x13331] {name=Bb}\n:: chord[F7: 131211] {name=F7}\n::: /row\n\n```chordpro {alt=\"Silent Night, in B flat\"}\n{title: Silent Night}\n| [Bb]Silent night, | holy night, |\n```\n",
);

/** A blog with `installed` linked into its `node_modules` from the repository's packs, `dependencies` its own. */
async function musicBlog(installed: readonly string[], dependencies: readonly string[]): Promise<string> {
  const pkg = JSON.stringify({ name: "songbook", private: true, dependencies: Object.fromEntries(dependencies.map((name) => [`@comp-markdown/${name}`, "^0"])) });
  const dir = await writeBlog({ ...BLOG, "package.json": pkg, "posts/silent-night.comp.md": SILENT_NIGHT }, OUT);
  await mkdir(join(dir, "node_modules", "@comp-markdown"), { recursive: true });
  for (const name of installed) await symlink(join(PACKS, name), join(dir, "node_modules", "@comp-markdown", name), "dir");
  return dir;
}

const W121 = /: W121 /;
const made: string[] = [];

afterAll(async () => {
  await Promise.all(made.map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("a blog's library packs", () => {
  it("are offered with no configuration listing them, so the music packs' components draw", async () => {
    const dir = await musicBlog(["chord", "chord-sheet", "chord-shapes", "guitar-player"], ["chord", "chord-sheet"]);
    made.push(dir);
    const site = await buildSite(dir, { drafts: false });
    expect(site.warnings.filter((warning) => W121.test(warning))).toEqual([]);
    const files = [...site.files.keys()];
    for (const library of ["chord-shapes", "guitar-player"]) {
      expect(files.some((path) => path.includes(`@comp-markdown/${library}@`)), `the frames have ${library}`).toBe(true);
    }
  });

  it("still say W121 for one that isn't installed", async () => {
    const dir = await musicBlog(["chord", "chord-sheet", "guitar-player"], ["chord", "chord-sheet"]);
    made.push(dir);
    const site = await buildSite(dir, { drafts: false });
    expect(site.warnings.filter((warning) => W121.test(warning))).toEqual(expect.arrayContaining([expect.stringContaining("@comp-markdown/chord-shapes")]));
  });
});
