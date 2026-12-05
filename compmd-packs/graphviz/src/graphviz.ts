// `graphviz`: draws a Graphviz graph from a ```dot block, its text the `code` param, or from a leaf whose `code` is
// computed from data. Graphviz is bundled in as WebAssembly (@viz-js/viz), and runs in the host's strict sandbox.
import { instance, type RenderOptions, type Viz } from "@viz-js/viz";
import { draw, type Scheme, type TypeStyle } from "@compmd/pack/component";

/** Graphviz's layout engines. */
export type Engine = "dot" | "neato" | "fdp" | "sfdp" | "circo" | "twopi" | "osage" | "patchwork";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  /** The graph's source, in the DOT language: the code block's text, or the leaf's param. */
  code: string;
  engine: Engine;
}

/** The lines' and labels' colour in `scheme`: the page's text colour, close to it, rather than Graphviz's black. */
export function inkOf(scheme: Scheme): string {
  return scheme === "dark" ? "#e6edf3" : "#1f2328";
}

/**
 * Graphviz's default attributes for a draw in `scheme` and the box's `type`: no background, lines and labels in the
 * page's colour, labels in the box's font. A graph's own attributes win over them, as Graphviz's `-G`, `-N` and `-E` do.
 */
export function defaultsOf(scheme: Scheme, type?: TypeStyle): Pick<RenderOptions, "graphAttributes" | "nodeAttributes" | "edgeAttributes"> {
  const ink = inkOf(scheme);
  const font: Record<string, string> = type ? { fontname: type.family } : {};
  return {
    graphAttributes: { bgcolor: "transparent", color: ink, fontcolor: ink, ...font },
    nodeAttributes: { color: ink, fontcolor: ink, ...font },
    edgeAttributes: { color: ink, fontcolor: ink, ...font },
  };
}

/**
 * The SVG Graphviz wrote, as an element no wider than Graphviz drew it: a graph keeps its own size, its labels the
 * size of the box's text, in a box wider than it, and shrinks to fit a narrower one.
 */
export function atNaturalSize(markup: string): Element {
  // As HTML, as inline SVG reaches a page: Graphviz's XML prologue is left out.
  const template = document.createElement("template");
  template.innerHTML = markup;
  const svg = template.content.querySelector("svg");
  if (svg === null) throw new Error("Graphviz drew no SVG");
  const width = svg.getAttribute("width");
  if (width !== null) svg.style.setProperty("max-width", width);
  return svg;
}

/** Graphviz, compiled once per frame. */
let viz: Promise<Viz> | undefined;

export default draw<Params>(
  async ({ code, engine }, { scheme, type }) => {
    viz ??= instance();
    const result = (await viz).render(code, { format: "svg", engine, ...defaultsOf(scheme, type) });
    if (result.status !== "success") {
      const found = result.errors.find((error) => error.level === "error") ?? result.errors[0];
      throw new Error(`Graphviz couldn't read this graph: ${found?.message.trim() ?? "no output"}`);
    }
    return atNaturalSize(result.output);
  },
  { role: "img" },
);
