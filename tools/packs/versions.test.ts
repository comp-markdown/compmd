import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { packAt } from "./testing.ts";
import { differing, documentVersion, errors, manifestVersion, readPacks, withVersion } from "./versions.ts";

describe("the packs of a repository", () => {
  it("are its packs folder's packages, but private ones, which packs bundle", () => {
    const root = mkdtempSync(join(tmpdir(), "packs-"));
    try {
      const write = (name: string, manifest: object) => {
        mkdirSync(join(root, "compmd-packs", name), { recursive: true });
        writeFileSync(join(root, "compmd-packs", name, "package.json"), JSON.stringify(manifest));
      };
      write("card", { name: "@comp-markdown/card", version: "0.1.0" });
      write("embed", { name: "@comp-markdown/embed", version: "0.0.0", private: true });
      writeFileSync(join(root, "compmd-packs", "versions.json"), '{ "card": "0.1.0" }');
      assert.deepEqual(
        readPacks(root).packs.map((pack) => pack.name),
        ["card"],
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("a pack's versions", () => {
  it("are read from package.json and from the document's export.version", () => {
    const pack = packAt("card", "0.1.0", "0.0.9");
    assert.equal(manifestVersion(pack.manifest), "0.1.0");
    assert.equal(documentVersion(pack.document), "0.0.9");
  });

  it("are written into both, the rest of each file as it was", () => {
    const pack = packAt("card", "0.1.0");
    const next = withVersion(pack, "0.2.0");
    assert.equal(next.manifest, pack.manifest.replace('"version": "0.1.0"', '"version": "0.2.0"'));
    assert.equal(next.document, pack.document.replace('version: "0.1.0"', 'version: "0.2.0"'));
  });

  it("aren't read from a version key outside export", () => {
    const document = `---\nmd:\n  version: 1\n  export:\n    pack: "@comp-markdown/card"\n    version: "0.3.0"\n---\n`;
    assert.equal(documentVersion(document), "0.3.0");
  });
});

describe("versions.json against the packs", () => {
  it("finds a pack it doesn't name, a name that isn't a pack, a bad version and a missing export.version", () => {
    const noExport = { ...packAt("chart", "0.1.0"), document: "# chart\n" };
    assert.deepEqual(errors({ card: "0.1.0", gone: "1.0.0", chart: "next" }, [packAt("card", "0.1.0"), noExport, packAt("music", "0.1.0")]), [
      "compmd-packs/music has no version in compmd-packs/versions.json",
      "compmd-packs/versions.json names gone, which isn't a pack in compmd-packs/",
      'compmd-packs/versions.json gives chart "next", which isn\'t a version',
      "compmd-packs/chart/index.comp.md has no export.version",
    ]);
  });

  it("finds the packs whose files don't have their version, with what they have", () => {
    const behind = differing({ card: "0.2.0", chart: "0.1.0", music: "0.1.0" }, [packAt("card", "0.1.0"), packAt("chart", "0.1.0"), packAt("music", "0.1.0", "0.0.1")]);
    assert.deepEqual(
      behind.map(({ pack, version, written }) => [pack.name, version, written]),
      [
        ["card", "0.2.0", ["0.1.0", "0.1.0"]],
        ["music", "0.1.0", ["0.0.1"]],
      ],
    );
  });

  it("asks a library pack for no document, and any other pack for its export.version", () => {
    const manifest = (compmd: object) => JSON.stringify({ name: "@comp-markdown/chord-shapes", version: "0.5.1", compmd }, null, 2);
    assert.deepEqual(errors({ "chord-shapes": "0.5.1" }, [{ name: "chord-shapes", manifest: manifest({ library: "dist/index.js" }), document: "" }]), []);
    assert.deepEqual(errors({ "chord-shapes": "0.5.1" }, [{ name: "chord-shapes", manifest: manifest({ document: "./index.comp.md" }), document: "" }]), ["compmd-packs/chord-shapes/index.comp.md has no export.version"]);
  });

  it("finds nothing when they agree", () => {
    const packs = [packAt("card", "0.1.0"), packAt("chart", "1.0.0-beta.1")];
    assert.deepEqual(errors({ card: "0.1.0", chart: "1.0.0-beta.1" }, packs), []);
    assert.deepEqual(differing({ card: "0.1.0", chart: "1.0.0-beta.1" }, packs), []);
  });
});
