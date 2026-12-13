import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { archiveError, installDir, RENDERERS_FILE, type Renderer } from "./build.ts";

const renderers = JSON.parse(readFileSync(join(import.meta.dirname, "../..", RENDERERS_FILE), "utf8")) as Renderer[];

test("the renderers are cmark and cmark-gfm, each pinned to a release and its archive's SHA-256", () => {
  assert.deepEqual(
    renderers.map(({ name }) => name),
    ["cmark", "cmark-gfm"],
  );
  for (const renderer of renderers) {
    assert.match(renderer.sha256, /^[0-9a-f]{64}$/);
    assert.ok(renderer.archive.endsWith(`/refs/tags/${renderer.version}.tar.gz`), renderer.archive);
  }
});

test("an archive is taken only when its SHA-256 is the pinned one", () => {
  const bytes = new TextEncoder().encode("an archive");
  const renderer = { ...renderers[0], sha256: createHash("sha256").update(bytes).digest("hex") } as Renderer;
  assert.equal(archiveError(renderer, bytes), undefined);
  assert.match(archiveError(renderer, new TextEncoder().encode("another")) ?? "", /^cmark 0\.31\.2: the archive's SHA-256 is [0-9a-f]{64}, not the pinned/);
});

test("each renderer is installed in a folder of its own version under target/", () => {
  assert.deepEqual(renderers.map(installDir), ["target/reference-renderers/cmark-0.31.2", "target/reference-renderers/cmark-gfm-0.29.0.gfm.14"]);
});
