// `draw`, through the testing kit, as a pack's tests use both.
import { describe, expect, it, vi } from "vitest";
import { draw } from "./component.ts";
import { mountForTest } from "./testing.ts";

/** A promise a test settles when it likes. */
function later<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

describe("draw", () => {
  it("draws SVG text or an element, with the role and the fallback's text as its label", async () => {
    const svg = mountForTest(
      draw<{ code: string }>(({ code }) => `<svg><text>${code}</text></svg>`, { role: "img" }),
      { params: { code: "A" }, fallback: "A diagram of A" },
    );
    await svg.settled();
    const drawing = svg.target.querySelector("[role=img]");
    expect(drawing?.getAttribute("aria-label")).toBe("A diagram of A");
    expect(drawing?.querySelector("text")?.textContent).toBe("A");
    const element = mountForTest(draw(() => Object.assign(document.createElement("b"), { textContent: "drawn" })));
    await element.settled();
    expect(element.target.textContent).toBe("drawn");
    expect(element.target.querySelector("[role]")).toBeNull();
    svg.destroy();
    element.destroy();
  });

  it("draws in the box's language, and again in the new one when it changes", async () => {
    const month = mountForTest(
      draw((_params, { lang }) => new Intl.DateTimeFormat(lang, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 2, 14)))),
      { lang: "fr" },
    );
    await month.settled();
    expect(month.target.textContent).toBe("mars");
    month.setLang("de");
    await month.settled();
    expect(month.target.textContent).toBe("März");
    month.destroy();
  });

  it("keeps the last drawing until the next is ready, and drops one a newer draw overtakes", async () => {
    const slow = later<string>();
    const fast = later<string>();
    const draws = [slow, fast];
    const chart = mountForTest(draw(() => draws.shift()?.promise ?? "third"), { params: { n: 1 } });
    chart.update({ n: 2 });
    fast.resolve("second");
    await chart.settled();
    expect(chart.target.textContent).toBe("second");
    slow.resolve("first");
    await slow.promise;
    await Promise.resolve();
    expect(chart.target.textContent).toBe("second");
    chart.update({ n: 3 });
    expect(chart.target.textContent).toBe("second");
    await chart.settled();
    expect(chart.target.textContent).toBe("third");
    chart.destroy();
  });

  it("fails with what the drawing threw, shows the fallback, and draws again at the next update", async () => {
    const chart = mountForTest(
      draw<{ code: string }>(({ code }) => {
        if (code === "A -->") throw new Error("Parse error on line 1");
        return `<svg><text>${code}</text></svg>`;
      }),
      { params: { code: "A -->" }, fallback: "A diagram" },
    );
    await chart.settled();
    expect(chart.failures).toEqual(["Parse error on line 1"]);
    expect(chart.target.textContent).toBe("A diagram");
    chart.update({ code: "A to B" });
    await chart.settled();
    expect(chart.target.textContent).toBe("A to B");
    chart.destroy();
  });

  it("draws again in the new scheme", async () => {
    const chart = mountForTest(draw((_, { scheme }) => scheme), { scheme: "dark" });
    await chart.settled();
    expect(chart.target.textContent).toBe("dark");
    chart.setScheme("light");
    await chart.settled();
    expect(chart.target.textContent).toBe("light");
    chart.destroy();
  });

  it("fits a drawing that is one SVG in its box by the box's fit, and again when the fit changes", async () => {
    const fits: string[] = [];
    const code = mountForTest(
      draw((_, { fit }) => {
        fits.push(fit.mode);
        return `<svg viewBox="0 0 8 8"></svg>`;
      }),
      { fit: { mode: "cover", x: 0, y: 1, sized: false } },
    );
    await code.settled();
    const holder = code.target.firstElementChild as HTMLElement;
    expect([holder.style.width, holder.style.height]).toEqual(["100%", "100%"]);
    expect(code.target.querySelector("svg")?.getAttribute("preserveAspectRatio")).toBe("xMinYMax slice");
    code.setFit({ mode: "fill", x: 0.5, y: 0.5, sized: false });
    await code.settled();
    expect(code.target.querySelector("svg")?.getAttribute("preserveAspectRatio")).toBe("none");
    expect(fits).toEqual(["cover", "fill"]);
    code.destroy();
  });

  it("leaves a drawing of several elements, or of text, to flow", async () => {
    const list = mountForTest(draw(() => `<svg viewBox="0 0 8 8"></svg><p>A caption</p>`));
    await list.settled();
    expect(list.target.querySelector("svg")?.hasAttribute("preserveAspectRatio")).toBe(false);
    list.destroy();
  });

  it("draws one at a time when asked, for a library with one global configuration", async () => {
    const order: string[] = [];
    const first = later<string>();
    const renderer = draw<{ name: string }>(
      async ({ name }) => {
        order.push(`start ${name}`);
        if (name === "one") await first.promise;
        order.push(`end ${name}`);
        return name;
      },
      { oneAtATime: true },
    );
    const one = mountForTest(renderer, { params: { name: "one" } });
    const two = mountForTest(renderer, { params: { name: "two" } });
    await Promise.resolve();
    expect(order).toEqual(["start one"]);
    first.resolve("");
    await two.settled();
    expect(order).toEqual(["start one", "end one", "start two", "end two"]);
    one.destroy();
    two.destroy();
  });

  it("gives a drawing the host's `open`, to offer a file param's file from its buttons", async () => {
    const opened: [string, string | undefined][] = [];
    let offer: ((param: string, how?: "save" | "view") => void) | undefined;
    const mount = draw((_params, { open }) => {
      offer = open;
      return "drawn";
    });
    const target = document.createElement("div");
    const fallback = { text: "", element: document.createElement("span") };
    mount(target, { params: {}, slots: {}, set: () => undefined, fallback, headingLevel: 2, scheme: "light", fit: { mode: "contain", x: 0.5, y: 0.5, sized: false }, type: { family: "serif", size: 16, weight: "400", style: "normal", color: "rgb(0, 0, 0)", lineHeight: "normal", letterSpacing: "normal" }, lang: "en", fail: () => undefined, busy: () => undefined, open: (param, how) => opened.push([param, how]), expand: () => undefined, expanded: false, frame: () => undefined, save: () => Promise.resolve(), mode: "view" });
    await vi.waitFor(() => {
      expect(target.textContent).toBe("drawn");
    });
    offer?.("src", "view");
    expect(opened).toEqual([["src", "view"]]);
  });

  it("gives a drawing `expand`, and tells it when the box goes over the window or back, without drawing it again", async () => {
    let draws = 0;
    const followed: boolean[] = [];
    const mounted = mountForTest(
      draw((_params, { expand, expanded, onExpanded }) => {
        draws += 1;
        onExpanded?.((now) => followed.push(now));
        const button = Object.assign(document.createElement("button"), { textContent: String(expanded) });
        button.addEventListener("click", () => expand?.(true));
        return button;
      }),
    );
    await mounted.settled();
    expect(mounted.target.textContent).toBe("false");
    mounted.target.querySelector("button")?.click();
    mounted.collapse();
    await mounted.settled();
    expect([mounted.expansions, followed, draws]).toEqual([[true], [true, false], 1]);
    mounted.update({ n: 2 });
    await mounted.settled();
    expect(draws).toBe(2);
    mounted.destroy();
  });

  it("tells the page it is drawing, until the drawing shows or a newer draw overtakes it (`busy`)", async () => {
    const slow = later<string>();
    const busy: Promise<unknown>[] = [];
    const mount = draw(() => slow.promise);
    const target = document.createElement("div");
    const fallback = { text: "", element: document.createElement("span") };
    const mounted = mount(target, { params: {}, slots: {}, set: () => undefined, fallback, headingLevel: 2, scheme: "light", fit: { mode: "contain", x: 0.5, y: 0.5, sized: false }, type: { family: "serif", size: 16, weight: "400", style: "normal", color: "rgb(0, 0, 0)", lineHeight: "normal", letterSpacing: "normal" }, lang: "en", fail: () => undefined, busy: (work) => busy.push(work), open: () => undefined, expand: () => undefined, expanded: false, frame: () => undefined, save: () => Promise.resolve(), mode: "view" });
    const ended: number[] = [];
    void busy[0]?.then(() => ended.push(1));
    mounted?.update?.({ n: 2 }, {});
    await Promise.resolve();
    expect(ended, "overtaken, it is done").toEqual([1]);
    void busy[1]?.then(() => ended.push(2));
    slow.resolve("drawn");
    await vi.waitFor(() => {
      expect(ended).toEqual([1, 2]);
    });
    expect(target.textContent).toBe("drawn");
  });

  it("doesn't fail for a draw that was overtaken or a component that went, and empties its box when it goes", async () => {
    const pending = later<string>();
    const chart = mountForTest(draw(() => pending.promise));
    const target = chart.target;
    chart.destroy();
    pending.reject(new Error("too late"));
    await chart.settled();
    expect(chart.failures).toEqual([]);
    expect(target.childNodes).toHaveLength(0);
  });
});
