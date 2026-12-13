import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { packSpec, specProblems } from "./pack-spec.ts";
import { packAt } from "./testing.ts";

/** `name`'s files at 1.0.0 with `compmd` as given in its `package.json`. */
const withCompmd = (name: string, compmd: unknown) => {
  const pack = packAt(name, "1.0.0");
  return { ...pack, manifest: JSON.stringify({ ...(JSON.parse(pack.manifest) as object), compmd }) };
};

describe("a pack's spec version", () => {
  it("is its compmd.spec, or 1.0 when it gives none or its compmd is a path", () => {
    assert.deepEqual(packSpec(withCompmd("card", { document: "./index.comp.md", spec: "1.12" }).manifest), { written: "1.12", version: { major: 1, minor: 12 } });
    assert.deepEqual(packSpec(withCompmd("card", { document: "./index.comp.md" }).manifest), { written: "1.0", version: { major: 1, minor: 0 } });
    assert.deepEqual(packSpec(withCompmd("card", "./index.comp.md").manifest), { written: "1.0", version: { major: 1, minor: 0 } });
    assert.deepEqual(packSpec(packAt("card", "1.0.0").manifest), { written: "1.0", version: { major: 1, minor: 0 } });
  });

  it("is written as it is when it isn't MAJOR.MINOR", () => {
    for (const [spec, written] of [["1", "1"], ["1.0.0", "1.0.0"], ["v1.0", "v1.0"], [1, "1"]] as const) {
      assert.deepEqual(packSpec(withCompmd("card", { spec }).manifest), { written, version: undefined });
    }
  });
});

describe("the packs a CompMD release can't load by their spec version", () => {
  const packs = [
    withCompmd("same", { spec: "1.0" }),
    withCompmd("earlier", { spec: "1.1" }),
    withCompmd("later", { spec: "1.3" }),
    withCompmd("other-major", { spec: "2.0" }),
    withCompmd("bad", { spec: "1" }),
    packAt("none", "1.0.0"),
  ];

  it("names a later minor version, another major version and a value that isn't a version", () => {
    assert.deepEqual(specProblems(packs, "1.2", "1.4.0"), [
      "later is written for spec 1.3, later than 1.2, which CompMD 1.4.0, the latest on npm, implements",
      "other-major is written for spec 2.0, another major version than 1.2, which CompMD 1.4.0, the latest on npm, implements",
      "bad's compmd.spec, 1, isn't a spec version MAJOR.MINOR",
    ]);
  });

  it("reads a draft as the version it drafts", () => {
    assert.deepEqual(specProblems([withCompmd("card", { spec: "1.0" })], "1.0-draft.33", "0.20.0"), []);
    assert.deepEqual(specProblems([withCompmd("card", { spec: "1.1" })], "1.1-draft.2", "1.1.0"), []);
  });

  it("refuses a processor version that isn't a spec version", () => {
    assert.throws(() => specProblems(packs, "draft", "0.1.0"), /CompMD 0.1.0's processor implements "draft", which isn't a spec version/);
  });
});
