import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { formatVersion, initVersion, rootFiles } from "./init-version.ts";

const GENERATED = "2026-12-02T05:00:00.000Z";

describe("formatVersion", () => {
  it("takes a whole number from 1, and says what it got otherwise", () => {
    assert.equal(formatVersion("1"), 1);
    assert.equal(formatVersion("12"), 12);
    for (const wrong of ["0", "v2", "1.5", "-1", "01", ""]) assert.throws(() => formatVersion(wrong), new RegExp(`got \`${wrong.replace(".", "\\.")}\``));
    assert.throws(() => formatVersion(undefined), /got none/);
  });
});

describe("rootFiles", () => {
  it("are the page and both lists, in the version's format, with no items", () => {
    const [page, packs, names] = rootFiles(2, GENERATED);
    assert.equal(page?.name, "index.html");
    assert.match(page?.text ?? "", /<title>The CompMD pack index, format 2<\/title>/);
    assert.match(page?.text ?? "", /<a href="packs\.json">.*<a href="names\.json">/s);
    assert.deepEqual([packs?.name, JSON.parse(packs?.text ?? "")], ["packs.json", { format: 2, generated: GENERATED, packs: [] }]);
    assert.deepEqual([names?.name, JSON.parse(names?.text ?? "")], ["names.json", { format: 2, names: {} }]);
  });
});

describe("initVersion", () => {
  it("writes the version's root, and never over what is there", () => {
    const site = mkdtempSync(join(tmpdir(), "index-site-"));
    assert.deepEqual(initVersion(site, 1, GENERATED), ["index.html", "packs.json", "names.json"].map((name) => join(site, "v1", name)));
    assert.deepEqual(JSON.parse(readFileSync(join(site, "v1", "packs.json"), "utf8")), { format: 1, generated: GENERATED, packs: [] });

    mkdirSync(join(site, "v2"));
    writeFileSync(join(site, "v2", "packs.json"), "the builder's");
    assert.throws(() => initVersion(site, 2, GENERATED), /format 2 is started already: .*v2\/packs\.json is there/);
    assert.deepEqual(readdirSync(join(site, "v2")), ["packs.json"]);
    assert.equal(readFileSync(join(site, "v2", "packs.json"), "utf8"), "the builder's");
  });
});
