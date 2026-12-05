import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import { examplesOf, firstExamples, namedPreviews, packsToTake, PREVIEW_HEIGHT, PREVIEW_WIDTH, previewClip, sectionsOf } from "./take-previews.ts";

describe("the packs' pictures", () => {
  it("are taken of every pack, or of those named", () => {
    assert.deepEqual(packsToTake([], ["card", "chart"]), ["card", "chart"]);
    assert.deepEqual(packsToTake(["chart"], ["card", "chart"]), ["chart"]);
  });

  it("refuse a pack that isn't one", () => {
    assert.throws(() => packsToTake(["charts"], ["card", "chart"]), /no pack charts in compmd-packs\//);
  });

  it("show the top of the demo's page, 16:9", () => {
    assert.deepEqual(previewClip({ x: 0, y: 41 }), { x: 0, y: 41, width: 960, height: 540 });
    assert.equal(PREVIEW_WIDTH / PREVIEW_HEIGHT, 16 / 9);
  });

  it("of a built-in, one per component, each its demo's section headed by the component's name", () => {
    assert.deepEqual(sectionsOf("Intro.\n\n# box\n\nA box.\n\n## Not one\n\n# select-input\n\n# A heading of words\n"), ["box", "select-input"]);
  });

  it("of a pack's component, its first example in the demo", () => {
    const demo = [
      "````compmd {render=both}",
      "::: timeline",
      "- **1897**: the wall.",
      "::: /timeline",
      "````",
      "",
      "```compmd",
      "::: event {date=1}",
      "```",
      "",
      "````compmd {render=both}",
      "::: timeline",
      "::: event {date=1897}",
      "Built.",
      "::: /event",
      "::: /timeline",
      "````",
      "",
      "````compmd {render=both}",
      ":event-card[A leaf]",
      "````",
    ].join("\n");
    assert.equal(examplesOf(demo).length, 3);
    assert.deepEqual(firstExamples(demo, ["timeline", "event", "event-card", "badge"]), [
      ["timeline", 0],
      ["event", 1],
      ["event-card", 2],
    ]);
  });

  it("of a pack's components, those its `compmd.previews` names", () => {
    assert.deepEqual(namedPreviews(join(import.meta.dirname, "../../compmd-packs/timeline")), [
      ["timeline", "previews/timeline.png"],
      ["event", "previews/event.png"],
    ]);
  });
});
