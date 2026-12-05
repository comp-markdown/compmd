// The component with Graphviz itself, which runs here as it does in a frame: what it draws, in which colours and
// font, with which engine, and how it fails when Graphviz can't read the source. The browser tests draw it in the
// strict sandbox.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component, { defaultsOf, inkOf, type Engine } from "./graphviz.ts";

/** The component drawing `code` with `engine`, in `scheme`. */
const drawing = (code: string, engine: Engine = "dot", scheme: "light" | "dark" = "light") =>
  mountForTest(component, { params: { code, engine }, fallback: "Draft, then review", scheme });

describe("defaultsOf", () => {
  it("draws in the page's colour on no background, its labels in the box's font", () => {
    expect(inkOf("dark")).not.toBe(inkOf("light"));
    const defaults = defaultsOf("dark", { family: "Iowan Old Style, serif", size: 16 } as never);
    expect(defaults.graphAttributes).toMatchObject({ bgcolor: "transparent", color: inkOf("dark"), fontname: "Iowan Old Style, serif" });
    expect(defaults.nodeAttributes).toMatchObject({ color: inkOf("dark"), fontcolor: inkOf("dark") });
    expect(defaultsOf("light").edgeAttributes).toEqual({ color: inkOf("light"), fontcolor: inkOf("light") });
  });
});

describe("graphviz", () => {
  it("draws the graph as an image labelled with the fallback text, in the page's colour", async () => {
    const shown = drawing("digraph { Draft -> Review }");
    await shown.settled();
    const image = shown.target.querySelector("[role=img]");
    expect(image?.getAttribute("aria-label")).toBe("Draft, then review");
    const svg = image?.querySelector("svg");
    expect(svg?.textContent).toContain("Review");
    expect(svg?.querySelector(".edge path")?.getAttribute("stroke")).toBe(inkOf("light"));
    shown.destroy();
  });

  it("draws the graph no wider than Graphviz laid it out, so a small graph isn't blown up to the box's width", async () => {
    const small = drawing("digraph { A -> B }");
    const wide = drawing("digraph { rankdir=LR; A -> B -> C -> D -> E -> F }");
    await small.settled();
    await wide.settled();
    const maxWidth = (shown: typeof small) => shown.target.querySelector<SVGSVGElement>("svg")?.style.maxWidth;
    expect(maxWidth(small)).toMatch(/^\d+pt$/);
    expect(Number.parseFloat(maxWidth(wide) ?? "")).toBeGreaterThan(Number.parseFloat(maxWidth(small) ?? ""));
    small.destroy();
    wide.destroy();
  });

  it("draws again in the other scheme's colour when the page's changes", async () => {
    const shown = drawing("digraph { A -> B }", "dot", "dark");
    await shown.settled();
    const stroke = () => shown.target.querySelector(".edge path")?.getAttribute("stroke");
    expect(stroke()).toBe(inkOf("dark"));
    shown.setScheme("light");
    await shown.settled();
    expect(stroke()).toBe(inkOf("light"));
    shown.destroy();
  });

  it("keeps a graph's own colours", async () => {
    const shown = drawing('digraph { edge [color="#b45309"] A -> B }');
    await shown.settled();
    expect(shown.target.querySelector(".edge path")?.getAttribute("stroke")).toBe("#b45309");
    shown.destroy();
  });

  it("lays out with the engine given", async () => {
    const dot = drawing("graph { A -- B -- C -- A }", "dot");
    const circo = drawing("graph { A -- B -- C -- A }", "circo");
    await dot.settled();
    await circo.settled();
    const box = (shown: typeof dot) => shown.target.querySelector("svg")?.getAttribute("viewBox");
    expect(box(circo)).not.toBe(box(dot));
    dot.destroy();
    circo.destroy();
  });

  it("fails with what Graphviz found, shows the code, and draws once the code is fixed", async () => {
    const shown = drawing("digraph { A -> }");
    await shown.settled();
    expect(shown.failures).toEqual(["Graphviz couldn't read this graph: syntax error in line 1 near '}'"]);
    expect(shown.target.textContent).toBe("Draft, then review");
    shown.update({ code: "digraph { A -> B }", engine: "dot" });
    await shown.settled();
    expect(shown.target.querySelector("svg")?.textContent).toContain("B");
    shown.destroy();
  });
});
