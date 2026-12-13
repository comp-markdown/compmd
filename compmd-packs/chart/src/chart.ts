// `chart`: a chart of `md.data` rows (docs/first-components.md, *Charts*), drawn as SVG by Observable Plot, pie and
// donut by d3-shape. It has no aspect ratio of its own: it fills its box, which the document sizes (`height=20rem`),
// and draws again when the box changes size. Its label is its accessible name; it follows the colour scheme through
// the box's text colour, and prints as drawn.
import * as Plot from "@observablehq/plot";
import { component, DrawingSheet, fillBox, type TypeStyle } from "@compmd/pack/component";
import type { Params } from "./params.ts";
import { marginsOf } from "./margins.ts";
import { drawnBy } from "./plot-options.ts";
import { drawPie } from "./pie.ts";

export type { ChartType, Params, Row } from "./params.ts";

/** The size a chart takes where its box has none, as when nothing lays it out: Plot's own default width. */
const UNSIZED = { width: 640, height: 400 };

/**
 * A side of the chart: its box's, or `unsized` while the box has too little to hold a chart. Plot's axes take about 50
 * pixels each way, and in less its bars get a negative size, which the browser refuses; a frame starts 1 pixel tall,
 * and Chrome gives one off screen no other size until it is scrolled to. Its box's next size draws it again.
 */
const sideOf = (side: number, unsized: number): number => (side < 60 ? unsized : side);

/** The size of a chart's text, in pixels: a little smaller than the box's, as a chart's labels are; Plot's own without one. */
const textOf = (type: TypeStyle | undefined): number => (type === undefined ? 10 : Math.max(10, Math.round(type.size * 0.75)));

/** Plot's text in the box's colour and font, at `textOf`'s size. */
const styleOf = (type: TypeStyle | undefined) =>
  type === undefined ? { background: "transparent" } : { background: "transparent", color: type.color, fontFamily: type.family, fontSize: `${String(textOf(type))}px` };

/**
 * The chart `params` asks for, `width` by `height` pixels: an SVG, or an HTML figure with its legend, its left margin
 * `wider` pixels wider than estimated. Throws a `ChartError` when the use doesn't give a field its kind needs.
 */
export function drawChart(params: Params, width: number, height: number, type?: TypeStyle, wider = 0): Element {
  if (params.type === "pie" || params.type === "donut") return drawPie(params, width, height);
  const drawn = drawnBy(params);
  const { xTickRotate, ...estimated } = marginsOf(textOf(type), drawn.y, drawn.x, width);
  const margins = { ...estimated, marginLeft: estimated.marginLeft + wider };
  const x = xTickRotate === undefined ? drawn.x : { ...drawn.x, tickRotate: xTickRotate };
  return Plot.plot({ ...drawn, x, ...margins, width, height, style: styleOf(type), ...(params.description === undefined ? {} : { ariaDescription: params.description }) });
}

/** Takes the `<style>` elements out of `drawing`, whose CSS a strict frame would refuse there, and gives their text. */
function takeStyles(drawing: Element): string {
  const styles = Array.from(drawing.querySelectorAll("style"));
  for (const style of styles) style.remove();
  return styles.map((style) => style.textContent).join("\n");
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export default component<Params>((target, context) => {
  const box = fillBox(target.ownerDocument.createElement("div"));
  box.setAttribute("role", "img");
  const sheet = new DrawingSheet(target);
  let params = context.params;
  let drawnAt = "";
  const draw = () => {
    drawnAt = `${String(box.clientWidth)}x${String(box.clientHeight)}`;
    try {
      const width = sideOf(box.clientWidth, UNSIZED.width);
      const height = sideOf(box.clientHeight, UNSIZED.height);
      const place = (drawn: Element): Element => {
        // A chart with a legend is a figure, whose margins (the browser's 1em and 40px) would push it down and
        // narrow its SVG, which then shrinks. Set through the CSSOM, which a strict frame allows.
        if (drawn instanceof HTMLElement) drawn.style.margin = "0";
        box.replaceChildren(drawn);
        return drawn;
      };
      let drawing = place(drawChart(params, width, height, context.type));
      // Drawn again once if it reaches out of the box, as the margins are estimated before the text is laid out:
      // shorter by a legend's height, which is above the SVG Plot makes as tall as asked (against the height asked
      // for: the box may grow with what it holds while the frame finds its size); and with a left margin wide enough
      // for labels wider than estimated, such as large numbers up the side.
      const edge = box.getBoundingClientRect();
      const over = Math.ceil(drawing.getBoundingClientRect().bottom - edge.top) - height;
      const lefts = Array.from(drawing.querySelectorAll('[aria-label^="y-axis"] text'), (text) => text.getBoundingClientRect().left);
      const wider = Math.max(0, Math.ceil(edge.left - Math.min(edge.left, ...lefts)));
      const shorter = over > 0 && height - over >= 60 ? over : 0;
      if (shorter > 0 || wider > 0) drawing = place(drawChart(params, width, height - shorter, context.type, wider === 0 ? 0 : wider + 2));
      const css = takeStyles(drawing);
      box.setAttribute("aria-label", context.fallback.text);
      if (params.description === undefined) box.removeAttribute("aria-description");
      else box.setAttribute("aria-description", params.description);
      box.replaceChildren(drawing);
      sheet.replace(css, box);
      // After a failure, the box was the renderer's, with the fallback: the chart goes back into it.
      if (box.parentNode !== target) target.replaceChildren(box);
    } catch (error) {
      context.fail(messageOf(error));
    }
  };
  target.append(box);
  draw();
  const resized = new ResizeObserver(() => {
    if (`${String(box.clientWidth)}x${String(box.clientHeight)}` !== drawnAt && box.clientWidth > 0) draw();
  });
  resized.observe(box);
  return {
    update: (next) => {
      params = next;
      draw();
    },
    destroy: () => {
      resized.disconnect();
      sheet.drop();
      target.replaceChildren();
    },
  };
});
