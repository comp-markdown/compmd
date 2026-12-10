// Which of svguitar's marks light for each string: drawn by svguitar itself, a dot, a barre and an open circle.
import { SVGuitarChord } from "svguitar";
import { describe, expect, it } from "vitest";
import { diagramOf } from "./diagram.ts";
import { fingeringOf } from "./fingering.ts";
import { marksOf, SOUNDING_CLASS, StringMarks } from "./string-marks.ts";
import type { Voicing } from "./voicing.ts";

/** `voicing` as svguitar draws it on a guitar. */
function svgOf(voicing: Voicing): SVGSVGElement {
  const element = document.body.appendChild(document.createElement("div"));
  const diagram = diagramOf(voicing, "");
  new SVGuitarChord(element).configure({ strings: 6, frets: diagram.frets, position: diagram.position }).chord(diagram.chord).draw();
  const svg = element.querySelector("svg");
  if (svg === null) throw new Error("svguitar drew nothing");
  return svg;
}

/** The classes of each element that marks string `index`. */
const classesOf = (svg: Element, voicing: Voicing, index: number) => marksOf(svg, voicing, index).map((mark) => [...mark.classList].filter((name) => !name.startsWith("finger-") || name === "finger-string-" + String(index)).sort().join(" "));

describe("a string's mark", () => {
  const C = fingeringOf("x32010", "guitar");
  const svg = svgOf(C);

  it("is a fretted string's dot, without the finger's number in it", () => {
    expect(marksOf(svg, C, 1)).toHaveLength(1);
    expect(marksOf(svg, C, 1)[0]?.classList.contains("finger-string-1")).toBe(true);
  });

  it("is an open string's circle, and nothing for a string not played", () => {
    expect(classesOf(svg, C, 3)).toEqual(["open-string open-string-3"]);
    expect(marksOf(svg, C, 0)).toEqual([]);
  });

  it("is the barre that frets a string under it", () => {
    const F: Voicing = { frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], baseFret: 1, barres: [1] };
    const barred = svgOf(F);
    expect(marksOf(barred, F, 0).every((mark) => mark.classList.contains("barre-fret-0"))).toBe(true);
    expect(marksOf(barred, F, 0).length).toBeGreaterThan(0);
  });

  it("lights as its string sounds, and every lit mark clears at the end", () => {
    const marks = new StringMarks(svg, C);
    marks.light(1);
    marks.light(3);
    expect(svg.querySelectorAll(`.${SOUNDING_CLASS}`)).toHaveLength(2);
    marks.clear();
    expect(svg.querySelectorAll(`.${SOUNDING_CLASS}`)).toHaveLength(0);
  });
});
