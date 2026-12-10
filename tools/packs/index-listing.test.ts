import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { listingErrors } from "./index-listing.ts";

const LISTED = new Set(["@comp-markdown/card", "@comp-markdown/chart"]);

describe("every pack in the pack index", () => {
  it("passes a listed pack", () => {
    assert.deepEqual(listingErrors(["card", "chart"], LISTED, [], []), []);
  });

  it("fails a pack the index doesn't list, naming it and what to do", () => {
    assert.deepEqual(listingErrors(["card", "dial"], LISTED, [], []), [
      "compmd-packs/dial isn't in the pack index: release it and list it (RELEASING.md, *A new pack*), or name it in compmd-packs/unreleased.json until its first release",
    ]);
  });

  it("passes a pack before its first release, named unreleased", () => {
    assert.deepEqual(listingErrors(["card", "dial"], LISTED, ["dial"], []), []);
  });

  it("fails a pack named unreleased that the index lists: its first release is out", () => {
    assert.deepEqual(listingErrors(["card"], LISTED, ["card"], []), ["compmd-packs/unreleased.json names card, which the pack index lists: its first release is out, so take it out"]);
  });
});

describe("a library pack, never in the pack index", () => {
  it("passes one neither listed nor unreleased", () => {
    assert.deepEqual(listingErrors(["card", "chord-shapes"], LISTED, [], ["chord-shapes"]), []);
  });

  it("fails one named unreleased, and one the index lists", () => {
    assert.deepEqual(listingErrors(["chord-shapes"], LISTED, ["chord-shapes"], ["chord-shapes"]), ["compmd-packs/unreleased.json names chord-shapes, a library pack, which the pack index never lists: take it out"]);
    assert.deepEqual(listingErrors(["card"], LISTED, [], ["card"]), ["the pack index lists @comp-markdown/card, a library pack, which it never lists: take it out of compmd-index/listing.json"]);
  });
});
