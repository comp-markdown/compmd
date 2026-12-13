import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { request as httpRequest } from "node:http";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runBlogCommand } from "./cli.ts";
import { RELOAD_PATH } from "./reload-events.ts";
import { fileFor, isPagePath, serve } from "./serve.ts";
import { writeBlog } from "./test-blog.ts";

let dir: string;

beforeEach(async () => {
  dir = await writeBlog();
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await rm(dir, { recursive: true, force: true });
});

describe("cblo new", () => {
  it("writes a draft with its frontmatter filled in, and refuses a post that is there or a title with no slug", async () => {
    expect(await runBlogCommand(["new", "Why CompMD?"], dir, "2026-11-25")).toBe(0);
    expect(await readFile(join(dir, "posts/why-compmd.comp.md"), "utf8")).toBe('---\ntitle: "Why CompMD?"\ndate: 2026-11-25\nauthor: "Ada"\nsummary: ""\ntags: []\ndraft: true\n---\n\n');
    expect(await runBlogCommand(["new", "Why CompMD?"], dir, "2026-11-25")).toBe(1);
    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/why-compmd\.comp\.md is there already/));
    expect(await runBlogCommand(["new", "Other", "--slug", "my-other"], dir, "2026-11-25")).toBe(0);
    expect((await readdir(join(dir, "posts"))).sort()).toContain("my-other.comp.md");
    expect(await runBlogCommand(["new", "?!"], dir, "2026-11-25")).toBe(1);
    expect(await runBlogCommand(["new", "X", "--slug", "Not A Slug"], dir, "2026-11-25")).toBe(1);
  });
});

describe("cblo build", () => {
  it("writes the blog into its folder, without drafts", async () => {
    expect(await runBlogCommand(["build", "--out", join(dir, "out")], dir, "2026-11-25")).toBe(0);
    expect((await readdir(join(dir, "out"))).sort()).toEqual(["feed.xml", "first", "index.html", "posts.json", "second", "sitemap.xml", "style.css", "tags"]);
  });

  it("refuses to write into the blog, a folder holding it, or its posts, which it would empty first", async () => {
    for (const out of [".", "..", "posts", "posts/out"]) {
      expect(await runBlogCommand(["build", "--out", out], dir, "2026-11-25"), out).toBe(1);
    }
    expect((await readdir(join(dir, "posts"))).sort()).toContain("first.comp.md");
    expect(await runBlogCommand(["build", "--out", "dist"], dir, "2026-11-25"), "read against the blog").toBe(0);
    expect(await readdir(join(dir, "dist"))).toContain("index.html");
  });

  it("writes no draft's folder and no dot file", async () => {
    await mkdir(join(dir, "posts/draft"), { recursive: true });
    await writeFile(join(dir, "posts/draft/plan.svg"), "<svg/>");
    await writeFile(join(dir, "posts/first/.DS_Store"), "x");
    expect(await runBlogCommand(["build", "--out", "out"], dir, "2026-11-25")).toBe(0);
    expect(await readdir(join(dir, "out/first"))).toEqual(["index.html", "photo.svg"]);
    expect((await readdir(join(dir, "out"))).sort()).not.toContain("draft");
  });

  it("says how it is used when the command is wrong", async () => {
    expect(await runBlogCommand([], dir, "2026-11-25")).toBe(2);
    expect(await runBlogCommand(["publish"], dir, "2026-11-25")).toBe(2);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("cblo new <title>"));
  });
});

describe("cblo --help", () => {
  it("prints the commands and their options, with -h too", async () => {
    for (const help of ["--help", "-h"]) {
      expect(await runBlogCommand([help], dir, "2026-11-25"), help).toBe(0);
      expect(console.log).toHaveBeenLastCalledWith(
        ["usage:", "  cblo new <title> [--slug <slug>]", "  cblo dev [--port <port>] [--no-drafts]", "  cblo build [--out <folder>]", "  cblo --help"].join("\n"),
      );
    }
  });

  it("names an option it doesn't take, or one without its value, on one line, then the usage", async () => {
    expect(await runBlogCommand(["--version"], dir, "2026-11-25")).toBe(2);
    expect(console.error).toHaveBeenCalledWith("cblo: Unknown option '--version'");
    expect(console.error).toHaveBeenLastCalledWith(expect.stringContaining("cblo --help"));
    expect(await runBlogCommand(["dev", "--port"], dir, "2026-11-25")).toBe(2);
    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/^cblo: Option '--port <value>' argument missing$/));
  });
});

describe("cblo dev's arguments", () => {
  it("refuses a port that isn't a port number, saying so", async () => {
    for (const port of ["abc", "0", "65536", "80.5", ""]) {
      expect(await runBlogCommand(["dev", "--port", port], dir, "2026-11-25"), port).toBe(1);
      expect(console.error).toHaveBeenLastCalledWith(`--port is a port number, 1 to 65535: not ${port}`);
    }
  });
});

describe("cblo dev", () => {
  it("serves the blog at its path, drafts included unless --no-drafts, built again for each page", async () => {
    const server = await serve(dir, 0, { drafts: true });
    try {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      const get = (path: string) => fetch(`http://127.0.0.1:${String(port)}${path}`, { redirect: "manual" });
      expect((await get("/")).headers.get("location")).toBe("/blog/");
      const bare = await get("/blog");
      expect([bare.status, bare.headers.get("location")], "the blog's path without its /").toEqual([302, "/blog/"]);
      const draft = await get("/blog/draft/");
      expect(draft.headers.get("content-type")).toBe("text/html; charset=utf-8");
      expect(await draft.text()).toContain("<h1>Draft</h1>");
      expect((await get("/blog/first/photo.svg")).headers.get("content-type")).toBe("image/svg+xml");
      expect((await get("/blog/nothing/")).status).toBe(404);
    } finally {
      server.close();
    }
  });

  it("gives its pages the script that reloads them, tells them when a post is saved, and shows a mistake on the page", async () => {
    const server = await serve(dir, 0, { drafts: true });
    const stream = new AbortController();
    try {
      const address = server.address();
      const origin = `http://127.0.0.1:${String(typeof address === "object" && address ? address.port : 0)}`;
      const page = await (await fetch(`${origin}/blog/first/`)).text();
      expect(page).toContain(`new EventSource("${RELOAD_PATH}")`);
      expect(await (await fetch(`${origin}/blog/first/photo.svg`)).text()).not.toContain("EventSource");
      const events = await fetch(`${origin}${RELOAD_PATH}`, { signal: stream.signal });
      expect(events.headers.get("content-type")).toBe("text/event-stream");
      const reader = (events.body as ReadableStream<Uint8Array>).getReader();
      const next = async () => new TextDecoder().decode((await reader.read()).value);
      expect(await next()).toBe(": open\n\n");
      await writeFile(join(dir, "posts/first.comp.md"), "---\ntitle: First\ndate: 2026-11-01\nsummary: Changed.\n---\n\n::: box\nNot closed.\n");
      expect(await next()).toBe("data: reload\n\n");
      const mistake = await fetch(`${origin}/blog/first/`);
      expect(mistake.status).toBe(500);
      expect(await mistake.text()).toMatch(/first\.comp\.md[\s\S]*EventSource/);
    } finally {
      stream.abort();
      server.close();
    }
  });

  it("answers a path it can't read, or a page of another site naming it, with a 400, and goes on serving", async () => {
    const server = await serve(dir, 0, { drafts: true });
    try {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      /** The status of a GET of `path` with the `Host` given, as Node's own client sends it. */
      const statusOf = (path: string, host: string) =>
        new Promise<number | undefined>((resolve, reject) => {
          const asked = httpRequest({ host: "127.0.0.1", port, path, headers: { host } }, (response) => {
            response.resume();
            resolve(response.statusCode);
          });
          asked.on("error", reject);
          asked.end();
        });
      const local = `127.0.0.1:${String(port)}`;
      expect(await statusOf("/blog/%zz", local)).toBe(400);
      expect(await statusOf("//", local)).toBe(400);
      expect(await statusOf("/blog/", `attacker.example:${String(port)}`)).toBe(400);
      expect(await statusOf("/blog/", `localhost:${String(port)}`)).toBe(200);
      const page = await fetch(`http://${local}/blog/first/`);
      expect(page.headers.get("x-content-type-options")).toBe("nosniff");
    } finally {
      server.close();
    }
  });

  it("finds a folder's index.html, and nothing outside the blog's path", () => {
    const site = { files: new Map<string, string>([["index.html", "list"], ["a b/index.html", "post"]]), warnings: [] };
    expect(fileFor(site, "/blog/", "/blog/")).toBe("index.html");
    expect(fileFor(site, "/blog/", "/blog/a%20b/")).toBe("a b/index.html");
    expect(fileFor(site, "/blog/", "/other/")).toBeUndefined();
  });

  it("tells a page, built again when asked for, from a file a page asks for, served from that build", () => {
    expect(isPagePath("/blog/")).toBe(true);
    expect(isPagePath("/blog/first-packs/")).toBe(true);
    expect(isPagePath("/blog/first-packs/index.html")).toBe(true);
    expect(isPagePath("/blog/compmd/frames/2db85e6abe61a5bd/strict.html")).toBe(false);
    expect(isPagePath("/blog/first/photo.svg")).toBe(false);
  });
});
