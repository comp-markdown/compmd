// When a view has settled (docs/sandbox-protocol.md, Settled), as a host waits for it: after what its components draw
// late, after a render, and after a use's box gives its frame a new width, each a test.

import type { HostComponent } from "@compmd/processor";
import type { ExpandedRoot } from "@compmd/render";
import { afterEach, describe, expect, it } from "vitest";
import { nextRendering } from "../src/settling.ts";
import { closeViews, open, RESULT, use } from "./open-view.ts";

afterEach(closeViews);

/** A document of one use of `label` showing `text`. */
const page = (text: string): ExpandedRoot => ({ type: "root", children: [use(text)], inputs: RESULT });

const MODES = ["frame", "host"] as const;

/** `label`, but drawing a 120px block `ms` after it mounts, as a diagram drawn asynchronously does, and saying so with `busy`. */
const late = (ms: number): HostComponent => ({
  name: "label",
  language: "js",
  code: `export default function mount(target, { busy }) {
  busy(new Promise((done) => setTimeout(() => {
    target.append(Object.assign(document.createElement("div"), { className: "late", style: "height: 120px" }));
    done();
  }, ${String(ms)})));
}`,
  trust: { level: "strict" },
});

/** `label`, but drawing a block half as high as it is wide: its height follows its box's width. */
const halfAsHigh: HostComponent = {
  name: "label",
  language: "js",
  code: `export default function mount(target) {
  target.append(Object.assign(document.createElement("div"), { style: "width: 100%; aspect-ratio: 2" }));
}`,
  trust: { level: "strict" },
};

describe("when the page has settled", () => {
  for (const mode of MODES) {
    it(`settles only once a component that draws late has drawn and its frame is sized, with the container marked (${mode} mode)`, async () => {
      const { area, view } = open(mode, [late(400)]);
      const started = performance.now();
      view.render(page("one"));
      await view.settled();
      expect(performance.now() - started).toBeGreaterThanOrEqual(400);
      expect(area.hasAttribute("data-compmd-settled")).toBe(true);
      // In frame mode the use is in the page's frame, another origin's, which the test can't look into.
      if (mode === "host") expect(area.querySelector("iframe")?.getBoundingClientRect().height).toBe(120);
    });
  }

  it("settles again after a render, and not before what it drew has drawn (host mode)", async () => {
    const { area, view, events } = open("host", [late(300)]);
    view.render(page("one"));
    await view.settled();
    const settledBefore = events.settled.length;
    view.render({ type: "root", children: [use("one"), use("two")], inputs: RESULT });
    expect(area.hasAttribute("data-compmd-settled"), "a render unsettles it").toBe(false);
    await view.settled();
    expect(events.settled.length).toBeGreaterThan(settledBefore);
    expect([...area.querySelectorAll("iframe")].map((frame) => frame.getBoundingClientRect().height)).toEqual([120, 120]);
  });

  it("settles again when a use's box gives its frame a new width, once the frame has answered with its size at it (host mode)", async () => {
    const { area, view } = open("host", [halfAsHigh]);
    area.style.width = "400px";
    view.render(page("one"));
    await view.settled();
    const frame = area.querySelector("iframe");
    const wide = frame?.getBoundingClientRect();
    area.style.width = "200px";
    // The page's observer of the box gives the frame its width in the page's next rendering step.
    await nextRendering();
    expect(area.hasAttribute("data-compmd-settled"), "the new width unsettles it").toBe(false);
    await view.settled();
    const narrow = frame?.getBoundingClientRect();
    expect(narrow?.width).toBeLessThan(wide?.width ?? 0);
    expect(narrow?.height).toBeCloseTo((narrow?.width ?? 0) / 2, 1);
  });
});
