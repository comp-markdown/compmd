// The React and Svelte bindings (spec §7.6), through the page: params as props in camelCase, slots as children and
// named props, in camelCase too (`side-note` is `sideNote`), the rest in `compmd`, and state kept through an update. A
// slot's element keeps its focus.
import { createElement, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { afterEach, describe, expect, it } from "vitest";
import { react } from "../src/bindings/react.ts";
import { svelte } from "../src/bindings/svelte.svelte.ts";
import type { Mount } from "../src/contract.ts";
import { createPage } from "../src/page.ts";
import type { ExpandedComponent, ExpandedRoot } from "../src/tree.ts";
import Card from "./Card.svelte";
import Plots from "./Plots.svelte";
import { seen, type SeenProps } from "./seen.ts";

function ReactCard({ title, headingSize, children, sideNote, compmd }: { title: string; headingSize: string; children: ReactNode; sideNote: ReactNode; compmd: { headingLevel: number } }) {
  const [clicks, setClicks] = useState(0);
  return createElement(
    "section",
    null,
    createElement("h3", { "data-level": compmd.headingLevel, "data-size": headingSize }, title),
    createElement("button", {
      onClick: () => {
        setClicks((n) => n + 1);
      },
    }, String(clicks)),
    children,
    sideNote,
  );
}

const card = (title: string): ExpandedRoot => ({
  type: "root",
  children: [
    { type: "heading", depth: 1, children: [{ type: "text", value: "Page" }] },
    {
      type: "componentContainer",
      name: "card",
      params: [
        { key: "title", breakpoint: null, value: title },
        { key: "heading-size", breakpoint: null, value: "small" },
      ],
      children: [{ type: "componentLeaf", name: "notes", params: [], fallback: [] }],
      slots: [{ type: "componentSlot", name: "side-note", children: [{ type: "paragraph", children: [{ type: "text", value: "A side note" }] }] }],
    },
  ],
});

const notes: Mount = (target) => {
  target.appendChild(target.ownerDocument.createElement("textarea"));
};

let root: HTMLElement;
afterEach(() => {
  root.remove();
});

describe.each([
  ["React", react(ReactCard as never)],
  ["Svelte", svelte(Card as never)],
])("the %s binding", (_name, mount) => {
  it("passes params, slots and the heading level, and keeps state and focus through an update", () => {
    root = document.body.appendChild(document.createElement("main"));
    const page = createPage(root, { components: { card: mount, notes } });
    page.render(card("One"));
    const heading = root.querySelector("h3")!;
    expect(heading.textContent).toBe("One");
    expect(heading.dataset.level).toBe("2");
    expect(root.querySelector("section")?.textContent).toContain("A side note");

    const button = root.querySelector("button")!;
    flushSync(() => {
      button.click();
    });
    const area = root.querySelector("textarea")!;
    area.focus();
    page.render(card("Two"));

    expect(root.querySelector("h3")?.textContent).toBe("Two");
    expect(root.querySelector("button")?.textContent).toBe("1");
    expect(document.activeElement).toBe(area);
    page.destroy();
  });
});

const reactSeen: SeenProps = {};

function ReactPlots({ plots, compmd }: { plots: ({ number: number } | null)[]; compmd: { fail(message: string): void } }): ReactNode {
  reactSeen.compmd = compmd;
  return createElement("ol", null, ...plots.map((plot, i) => createElement("li", { key: i }, String(plot!.number))));
}

const plots = (...list: ({ number: number } | null)[]): ExpandedRoot => ({
  type: "root",
  children: [{ type: "componentLeaf", name: "plots", params: [{ key: "plots", breakpoint: null, value: list }], fallback: [{ type: "text", value: "The plots" }] }],
});

describe.each([
  ["React", react(ReactPlots as never), reactSeen],
  ["Svelte", svelte(Plots as never), seen],
])("the %s binding, after its component failed", (_name, mount, latest) => {
  it("draws again at the next change after a throw while updating (spec §7.4)", () => {
    root = document.body.appendChild(document.createElement("main"));
    const page = createPage(root, { components: { plots: mount } });
    page.render(plots({ number: 1 }, { number: 2 }));
    expect(root.querySelector("ol")?.textContent).toBe("12");

    page.render(plots(null, { number: 2 }));
    expect(root.textContent).toBe("The plots");

    page.render(plots({ number: 3 }, { number: 2 }));
    expect(root.querySelector("ol")?.textContent).toBe("32");
    page.destroy();
  });

  it("draws again at the next change after it called fail", () => {
    root = document.body.appendChild(document.createElement("main"));
    const page = createPage(root, { components: { plots: mount } });
    page.render(plots({ number: 1 }));
    latest.compmd?.fail("can't draw these");
    expect(root.textContent).toBe("The plots");

    page.render(plots({ number: 4 }));
    expect(root.querySelector("ol")?.textContent).toBe("4");
    page.destroy();
  });

  it("passes the box's fit as `compmd.fit`, and the new one when it changes (spec §7.4)", () => {
    root = document.body.appendChild(document.createElement("main"));
    const page = createPage(root, { components: { plots: mount } });
    page.render(plots({ number: 1 }));
    expect(latest.compmd?.fit).toEqual({ mode: "contain", x: 0.5, y: 0.5, sized: false });
    const [leaf] = plots({ number: 1 }).children as ExpandedComponent[];
    const params = [...(leaf?.params ?? []), { key: "object-fit", breakpoint: null, value: "cover" }, { key: "object-position", breakpoint: null, value: "end" }];
    page.render({ type: "root", children: [{ type: "componentLeaf", name: "plots", params, fallback: [] }] });
    expect(latest.compmd?.fit).toEqual({ mode: "cover", x: 1, y: 1, sized: false });
    page.destroy();
  });
});

it("gives React a param with a dash in camelCase", () => {
  root = document.body.appendChild(document.createElement("main"));
  createPage(root, { components: { card: react(ReactCard as never), notes } }).render(card("One"));
  expect(root.querySelector("h3")?.dataset.size).toBe("small");
});
