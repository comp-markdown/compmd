import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { blogSources, type BlogChange } from "./blog-change.ts";
import { watchBlog, type BlogWatch } from "./blog-watch.ts";
import { BLOG, writeBlog } from "./test-blog.ts";

let dir: string;
let watched: BlogWatch | undefined;
let changes: BlogChange[];

/** How far apart, in milliseconds, saves may come and still be one change, in these tests. */
const TOGETHER = 400;

/** How long a test waits for the watch to tell a change: file events come late on a loaded machine. */
const HEARD = { timeout: 10_000 };

const sleep = (milliseconds: number) => new Promise((done) => setTimeout(done, milliseconds));

/**
 * Once the watch hears saves: the system's file events start a moment after the watch does, later on a loaded
 * machine, so a post is saved until one is told (more than `TOGETHER` apart, or the saves would never settle). Then,
 * once nothing more comes (the blog's own writing, the other saves), what came is forgotten.
 */
async function hearing(): Promise<void> {
  await vi.waitFor(
    async () => {
      if (changes.length > 0) return;
      await writeFile(join(dir, "posts/first.comp.md"), "heard?");
      throw new Error("the watch hasn't told a save yet");
    },
    { timeout: 20_000, interval: TOGETHER * 3 },
  );
  for (let told = -1; told !== changes.length; ) {
    told = changes.length;
    await sleep(TOGETHER * 2);
  }
  changes = [];
}

beforeEach(async () => {
  dir = await writeBlog({ ...BLOG, "compmd.config.json": JSON.stringify({ packs: { "./components": {} } }), "components/index.comp.md": "" });
  await mkdir(join(dir, "node_modules"));
  changes = [];
  // Saves the test makes one after the other come together by the watcher's promise, not by the machine's speed: the
  // file events of two watchers can arrive further apart than `cblo dev`'s 50 ms on a loaded machine.
  watched = watchBlog(await blogSources(dir), (change) => changes.push(change), TOGETHER);
  await hearing();
}, 30_000);

afterEach(async () => {
  watched?.close();
  await rm(dir, { recursive: true, force: true });
});

describe("watchBlog", () => {
  it("says once that the pages changed, for the saves of a post that come together", async () => {
    await writeFile(join(dir, "posts/first.comp.md"), "one");
    await writeFile(join(dir, "posts/first.comp.md"), "two");
    await vi.waitFor(() => { expect(changes).toEqual(["page"]); }, HEARD);
  });

  it("says the script changed when the packs' configuration or a folder pack does, with a post saved together", async () => {
    await writeFile(join(dir, "posts/second.comp.md"), "text");
    await writeFile(join(dir, "components/index.comp.md"), "changed");
    await vi.waitFor(() => { expect(changes).toEqual(["client"]); }, HEARD);
  });

  it("says nothing for a file no page is made from", async () => {
    await writeFile(join(dir, "node_modules/x.js"), "");
    await writeFile(join(dir, "README.md"), "");
    await writeFile(join(dir, "posts/first.comp.md"), "last");
    await vi.waitFor(() => { expect(changes).toEqual(["page"]); }, HEARD);
  });

  it("says nothing once it is closed", async () => {
    watched?.close();
    await writeFile(join(dir, "theme.css"), "body {}");
    await sleep(200);
    expect(changes).toEqual([]);
  });
});
