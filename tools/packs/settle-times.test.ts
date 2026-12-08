import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BUDGET_MS, pagesOf, report, settleTime, STRESS_PAGES } from "./settle-times.ts";

describe("the packs' settle times", () => {
  it("time a pack's demo under the budget", () => {
    assert.deepEqual(pagesOf("timeline"), [{ pack: "timeline", document: "demo.comp.md", limitMs: BUDGET_MS }]);
  });

  it("time a stress page against its own limit, and the page that stands in for it under the budget", () => {
    assert.deepEqual(pagesOf("mermaid"), [
      { pack: "mermaid", document: "test/two-diagrams.comp.md", limitMs: BUDGET_MS },
      { pack: "mermaid", document: "demo.comp.md", limitMs: STRESS_PAGES.mermaid?.limitMs },
    ]);
  });

  it("count from the view's first settle to its last", () => {
    assert.equal(
      settleTime([
        [true, 100],
        [false, 110],
        [true, 250],
        [false, 260],
        [true, 380],
      ]),
      280,
    );
  });

  it("have none for a page that never settled, or isn't settled at the end", () => {
    assert.equal(settleTime([]), undefined);
    assert.equal(settleTime([[false, 10]]), undefined);
    assert.equal(
      settleTime([
        [true, 100],
        [false, 110],
      ]),
      undefined,
    );
  });

  it("report each page within its limit or over it", () => {
    const chart = { pack: "chart", document: "demo.comp.md", limitMs: BUDGET_MS };
    assert.deepEqual(report(chart, "WebKit", 212.4), { line: "ok    chart/demo.comp.md  WebKit  212 ms  (budget 500 ms)", within: true });
    assert.equal(report(chart, "Chrome", 501).within, false);
    assert.deepEqual(report(chart, "Chrome", undefined), { line: "OVER  chart/demo.comp.md  Chrome  never settled  (budget 500 ms)", within: false });
    assert.equal(report({ pack: "mermaid", document: "demo.comp.md", limitMs: 1_500 }, "WebKit", 1_200).line, "ok    mermaid/demo.comp.md  WebKit  1200 ms  (stress page, limit 1500 ms)");
  });
});
