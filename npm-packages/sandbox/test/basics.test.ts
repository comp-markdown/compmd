// The basics, the components the sandbox ships (`@compmd/basics`): each in the host's page (host mode) and in the
// page's frame (frame mode), as the processor gives them, components the host implements, trusted.

import type { HostComponent } from "@compmd/processor";
import type { ExpandedComponent, ExpandedNode, ExpandedRoot } from "@compmd/render";
import { afterEach, describe, expect, it } from "vitest";
import { probeCode } from "./harness.ts";
import { closeViews, open, RESULT, use } from "./open-view.ts";

afterEach(closeViews);

/** The basic `name` as the processor gives it. */
const basic = (name: string): HostComponent => ({ name, code: "", trust: { level: "trusted" }, pack: "@compmd/basics" });

/** A paragraph of `text`. */
const paragraph = (text: string): ExpandedNode => ({ type: "paragraph", children: [{ type: "text", value: text }] });

/** A use of the container `name` with `params`, holding `children`. */
const container = (name: string, params: Record<string, unknown>, children: ExpandedNode[], input?: string): ExpandedComponent => ({
  type: "componentContainer",
  name,
  params: Object.entries(params).map(([key, value]) => ({ key, breakpoint: null, value, ...(key === "selected" && input ? { input } : {}) })),
  children,
  slots: [],
});

describe("foldable", () => {
  /**
   * A strict component that says where it is: the summary of the fold around it and whether it is unfolded, once the
   * fold has placed it (slots are rendered before the component that holds them mounts).
   */
  const where: HostComponent = {
    name: "label",
    language: "js",
    code: probeCode(`async (target) => {
      for (let frame = 0; frame < 60 && !target.closest(".compmd-foldable-content"); frame++) await new Promise(requestAnimationFrame);
      const content = target.closest(".compmd-foldable-content");
      const summary = content?.previousElementSibling;
      return { summary: summary?.textContent ?? null, open: summary?.getAttribute("aria-expanded") ?? null, hidden: content?.hasAttribute("hidden") ?? null };
    }`),
    trust: { level: "strict" },
  };
  const fold = (children: ExpandedNode[], open = true): ExpandedRoot => ({ type: "root", children: [container("foldable", { summary: "Tide tables", open }, children)], inputs: RESULT });

  /** The fold of `area`: its summary button and its content. */
  const partsOf = (area: HTMLElement) => ({
    summary: area.querySelector<HTMLButtonElement>(".compmd-foldable-summary"),
    content: area.querySelector<HTMLElement>(".compmd-foldable-content"),
  });

  it("shows its content under its summary, a button that says it controls it, unfolded when `open` (host mode)", async () => {
    const { area, view, until, events } = open("host", [basic("foldable")]);
    view.render(fold([paragraph("High water at 06:12.")]));
    await until(() => events.rendered.length > 0);
    const { summary, content } = partsOf(area);
    expect(summary?.textContent).toBe("Tide tables");
    expect(summary?.getAttribute("aria-expanded")).toBe("true");
    expect(summary?.getAttribute("aria-controls")).toBe(content?.id);
    expect(content?.hidden).toBe(false);
    expect(content?.textContent).toContain("High water at 06:12.");
    expect(area.querySelector("iframe")).toBeNull();
    expect(events.error).toEqual([]);
  });

  it("folds and unfolds when the reader clicks its summary, and keeps the reader's choice until `open` changes", async () => {
    const { area, view, until, events } = open("host", [basic("foldable")]);
    view.render(fold([paragraph("High water at 06:12.")], false));
    await until(() => events.rendered.length > 0);
    const { summary, content } = partsOf(area);
    expect(summary?.getAttribute("aria-expanded")).toBe("false");
    expect(content?.getAttribute("hidden")).toBe("until-found");
    summary?.click();
    expect(summary?.getAttribute("aria-expanded")).toBe("true");
    expect(content?.hasAttribute("hidden")).toBe(false);
    view.render(fold([paragraph("High water at 06:15.")], false));
    await until(() => events.rendered.length > 1);
    expect(partsOf(area).summary?.getAttribute("aria-expanded")).toBe("true");
    view.render(fold([paragraph("High water at 06:15.")], true));
    await until(() => events.rendered.length > 2);
    partsOf(area).summary?.click();
    view.render(fold([paragraph("High water at 06:18.")], true));
    await until(() => events.rendered.length > 3);
    expect(partsOf(area).summary?.getAttribute("aria-expanded")).toBe("false");
    view.render(fold([paragraph("High water at 06:18.")], false));
    await until(() => events.rendered.length > 4);
    view.render(fold([paragraph("High water at 06:18.")], true));
    await until(() => events.rendered.length > 5);
    expect(partsOf(area).summary?.getAttribute("aria-expanded")).toBe("true");
  });

  it("unfolds when the browser's find in page matches its content", async () => {
    const { area, view, until, events } = open("host", [basic("foldable")]);
    view.render(fold([paragraph("High water at 06:12.")], false));
    await until(() => events.rendered.length > 0);
    const { summary, content } = partsOf(area);
    content?.dispatchEvent(new Event("beforematch"));
    expect(summary?.getAttribute("aria-expanded")).toBe("true");
    expect(content?.hasAttribute("hidden")).toBe(false);
  });

  it("prints open", async () => {
    const { view, until, events } = open("host", [basic("foldable")]);
    view.render(fold([paragraph("High water at 06:12.")], false));
    await until(() => events.rendered.length > 0);
    const rules = document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules]).map((rule) => rule.cssText).join("\n");
    expect(rules).toMatch(/@media print \{[^]*\.compmd-foldable-content\[hidden\] \{ display: block; \}/);
  });

  it("runs in the page's frame, as in the host's page (frame mode)", async () => {
    const { view, until, values, events } = open("frame", [basic("foldable"), where]);
    view.render(fold([use("inside")]));
    await until(() => values().length > 0);
    expect(values()[0]).toEqual({ summary: "Tide tables", open: "true", hidden: false });
    expect(events.error).toEqual([]);
  });
});

describe("steps", () => {
  /** An ordered list from `start`, each item one block: a paragraph of the text, or the block given. */
  const list = (items: (string | ExpandedNode)[], start: number | null = 1): ExpandedNode => ({
    type: "list",
    ordered: true,
    start,
    spread: false,
    children: items.map((item) => ({ type: "listItem", spread: false, checked: null, children: [typeof item === "string" ? paragraph(item) : item] })),
  });
  const how = (children: ExpandedNode[]): ExpandedRoot => ({ type: "root", children: [container("steps", {}, children)], inputs: RESULT });

  it("draws an ordered list as steps, numbered from its start, the rest as it is (host mode)", async () => {
    const { area, view, until, events } = open("host", [basic("steps")]);
    view.render(how([paragraph("Before you start: a terminal."), list(["Install the kit.", "Add your port.", "Draw the chart."], 3)]));
    await until(() => events.rendered.length > 0);
    const steps = area.querySelector<HTMLOListElement>("ol.compmd-steps-list");
    expect(steps?.getAttribute("role")).toBe("list");
    expect(steps?.style.counterReset).toBe("compmd-step 2");
    const items = [...(steps?.children ?? [])];
    expect(items.map((item) => getComputedStyle(item, "::before").content)).toEqual(["counter(compmd-step)", "counter(compmd-step)", "counter(compmd-step)"]);
    expect(items.map((item) => getComputedStyle(item, "::after").content)).toEqual(['""', '""', "none"]);
    expect(area.textContent).toContain("Before you start: a terminal.");
    expect(area.querySelectorAll(".compmd-steps-list")).toHaveLength(1);
    expect(events.error).toEqual([]);
  });

  it("runs in the page's frame, as in the host's page (frame mode)", async () => {
    /** A strict component in a step: whether its list is drawn as steps, and its step's number. */
    const where: HostComponent = {
      name: "label",
      language: "js",
      code: probeCode(`async (target) => {
        for (let frame = 0; frame < 60 && !target.closest(".compmd-steps-list"); frame++) await new Promise(requestAnimationFrame);
        const item = target.closest("li");
        return { steps: Boolean(target.closest(".compmd-steps-list")), number: item ? [...item.parentElement.children].indexOf(item) + 1 : null };
      }`),
      trust: { level: "strict" },
    };
    const { view, until, values, events } = open("frame", [basic("steps"), where]);
    view.render(how([list(["Install the kit.", use("inside")])]));
    await until(() => values().length > 0);
    expect(values()[0]).toEqual({ steps: true, number: 2 });
    expect(events.error).toEqual([]);
  });
});

describe("tabs", () => {
  const TABS = [basic("tabs"), basic("tab")];
  /** A tab labelled `label`, holding a paragraph of `text`. */
  const tab = (label: string, text: string) => container("tab", { label }, [paragraph(text)]);
  /** One use of `tabs` holding `children`, with `params`. */
  const group = (children: ExpandedNode[], params: Record<string, unknown> = {}, inputs: ExpandedRoot["inputs"] = {}): ExpandedRoot => ({
    type: "root",
    children: [container("tabs", params, children, "pm")],
    inputs,
  });
  const INSTALL = [tab("npm", "npm i @acme/kit"), tab("pnpm", "pnpm add @acme/kit"), tab("yarn", "yarn add @acme/kit")];

  /** The tabs of `area` and their panels, as the reader finds them. */
  const parts = (area: HTMLElement) => {
    const tabs = [...area.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    const panels = [...area.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
    const selected = () => tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
    const shown = () => panels.filter((panel) => !panel.hidden).map((panel) => panel.textContent);
    return { tabs, panels, selected, shown };
  };

  /** Presses `key` on the tab list of `area`. */
  const press = (area: HTMLElement, key: string) => area.querySelector('[role="tablist"]')?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

  it("shows the first tab, each labelled by its `tab`, as the ARIA tabs pattern has them", async () => {
    const { area, view, until, events } = open("host", TABS);
    view.render(group(INSTALL));
    await until(() => events.rendered.length > 0);
    const { tabs, panels, selected, shown } = parts(area);
    expect(tabs.map((tab) => tab.textContent)).toEqual(["npm", "pnpm", "yarn"]);
    expect(selected()).toBe(0);
    expect(shown()).toEqual([expect.stringContaining("npm i @acme/kit")]);
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
    expect(tabs[1]?.getAttribute("aria-controls")).toBe(panels[1]?.id);
    expect(panels[1]?.getAttribute("aria-labelledby")).toBe(tabs[1]?.id);
    expect(events.error).toEqual([]);
  });

  it("shows the tab the reader clicks, and moves between tabs with the arrow keys, Home and End", async () => {
    const { area, view, until, events } = open("host", TABS);
    view.render(group(INSTALL));
    await until(() => events.rendered.length > 0);
    const { tabs, selected, shown } = parts(area);
    tabs[1]?.click();
    expect(selected()).toBe(1);
    expect(shown()).toEqual([expect.stringContaining("pnpm add")]);
    press(area, "ArrowRight");
    expect(selected()).toBe(2);
    expect(document.activeElement).toBe(tabs[2]);
    press(area, "ArrowRight");
    expect(selected()).toBe(0);
    press(area, "ArrowLeft");
    expect(selected()).toBe(2);
    press(area, "Home");
    expect(selected()).toBe(0);
    press(area, "End");
    expect(selected()).toBe(2);
    expect(events.set).toEqual([]);
  });

  it("turns the arrow keys round in a right-to-left box", async () => {
    const { area, view, until, events } = open("host", TABS);
    area.dir = "rtl";
    view.render(group(INSTALL));
    await until(() => events.rendered.length > 0);
    press(area, "ArrowLeft");
    expect(parts(area).selected()).toBe(1);
  });

  it("labels an item that isn't a `tab` by its place", async () => {
    const { area, view, until, events } = open("host", TABS);
    view.render(group([paragraph("First"), tab("Second", "Second")]));
    await until(() => events.rendered.length > 0);
    expect(parts(area).tabs.map((tab) => tab.textContent)).toEqual(["1", "Second"]);
  });

  it("shows the tab its bound input names, and sets the input to the label the reader picks", async () => {
    const { area, view, until, events } = open("host", TABS);
    const inputs = { pm: { type: "string" as const, value: "pnpm" } };
    view.render(group(INSTALL, { selected: "pnpm" }, inputs));
    await until(() => events.rendered.length > 0);
    expect(parts(area).selected()).toBe(1);
    parts(area).tabs[2]?.click();
    await until(() => events.set.length > 0);
    expect(events.set).toEqual([{ input: "pm", value: "yarn" }]);
    expect(parts(area).selected()).toBe(2);
  });

  it("prints every tab, in order, under its label", async () => {
    const { area, view, until, events } = open("host", TABS);
    view.render(group(INSTALL));
    await until(() => events.rendered.length > 0);
    expect(parts(area).panels.map((panel) => panel.querySelector(".compmd-tabs-label")?.textContent)).toEqual(["npm", "pnpm", "yarn"]);
    const rules = document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules]).map((rule) => rule.cssText).join("\n");
    expect(rules).toMatch(/@media print \{[^]*\.compmd-tabs-list \{ display: none; \}[^]*\.compmd-tabs-panel\[hidden\] \{ display: block; \}/);
  });

  it("runs in the page's frame, its tabs and panels there (frame mode)", async () => {
    /**
     * A strict component in the second tab: the tabs' labels and whether its own panel shows, once `tabs` has placed
     * it in one (slots are rendered before the component that holds them mounts).
     */
    const where: HostComponent = {
      name: "label",
      language: "js",
      code: probeCode(`async (target) => {
        for (let frame = 0; frame < 60 && !target.closest('[role="tabpanel"]'); frame++) await new Promise(requestAnimationFrame);
        return {
          labels: [...target.ownerDocument.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent),
          hidden: target.closest('[role="tabpanel"]')?.hidden ?? null,
        };
      }`),
      trust: { level: "strict" },
    };
    const { view, until, values, events } = open("frame", [...TABS, where]);
    view.render({ ...group([tab("npm", "npm i @acme/kit"), container("tab", { label: "probe" }, [use("inside")])]), inputs: RESULT });
    await until(() => values().length > 0);
    expect(values()[0]).toEqual({ labels: ["npm", "probe"], hidden: true });
    expect(events.error).toEqual([]);
  });
});
