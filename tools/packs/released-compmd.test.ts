import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { onlyReleasedProblems } from "./released-compmd.ts";

describe("onlyReleasedProblems", () => {
  it("keeps what only the released tool finds, and leaves out the packs with nothing of the kind", () => {
    const released = new Map([
      ["guitar-tab", ["F037 `file` isn't a type", "dist/ is missing"]],
      ["chord", ["dist/ is missing"]],
      ["jq", []],
    ]);
    const current = new Map([
      ["guitar-tab", ["dist/ is missing"]],
      ["chord", ["dist/ is missing"]],
      ["jq", []],
    ]);
    assert.deepEqual(onlyReleasedProblems(released, current), new Map([["guitar-tab", ["F037 `file` isn't a type"]]]));
  });

  it("counts every problem of a pack this repository's tool didn't check", () => {
    assert.deepEqual(onlyReleasedProblems(new Map([["card", ["F001"]]]), new Map()), new Map([["card", ["F001"]]]));
  });
});
