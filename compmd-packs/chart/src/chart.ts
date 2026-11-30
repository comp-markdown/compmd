// `chart`: a chart of `md.data` rows (docs/first-components.md, *Charts*), drawn as SVG by Observable Plot, pie and
// donut by d3-shape. It has no aspect ratio of its own: it fills its box, which the document sizes (`height=20rem`),
// and draws again when the box changes size. Its label is its accessible name; it follows the colour scheme through
// the box's text colour, and prints as drawn.
import * as Plot from "@observablehq/plot";
import { component, DrawingSheet, fillBox, type TypeStyle } from "@compmd/pack/component";
import type { Params } from "./params.ts";
import { drawnBy } from "./plot-options.ts";
import { drawPie } from "./pie.ts";

export type { ChartType, Params, Row } from "./params.ts";

/** The size a chart takes where its box has none, as when nothing lays it out: Plot's own default width. */
const UNSIZED = { width: 640, height: 400 };

/** Plot's text a little smaller than the box's, as a chart's labels are. */
const styleOf = (type: TypeStyle | undefined) =>
  type === undefined ? { background: "transparent" } : { background: "transparent", color: type.color, fontFamily: type.family, fontSize: `${String(Math.max(10, Math.round(type.size * 0.75)))}px` };

/**
 * The chart `params` asks for, `width` by `height` pixels: an SVG, or an HTML figure with its legend. Throws a
 * `ChartError` when the use doesn't give a field its kind needs.
 */
export function drawChart(params: Params, width: number, height: number, type?: TypeStyle): Element {
  if (params.type === "pie" || params.type === "donut") return drawPie(params, width, height);
  return Plot.plot({ ...drawnBy(params), width, height, style: styleOf(type), ...(params.description === undefined ? {} : { ariaDescription: params.description }) });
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
    const width = box.clientWidth || UNSIZED.width;
    const height = box.clientHeight || UNSIZED.height;
    drawnAt = `${String(width)}x${String(height)}`;
    try {
      const drawing = drawChart(params, width, height, context.type);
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
