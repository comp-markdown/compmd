import { describe, expect, it } from "vitest";
import { diagramOf } from "./diagram.ts";

describe("diagramOf", () => {
  it("turns the strings round, the highest first, with x, open strings and fingers", () => {
    const { chord, position, frets } = diagramOf({ frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], baseFret: 1, barres: [] }, "C");
    expect(chord.fingers).toEqual([
      [6, "x"],
      [5, 3, "3"],
      [4, 2, "2"],
      [3, 0],
      [2, 1, "1"],
      [1, 0],
    ]);
    expect(chord.title).toBe("C");
    expect([position, frets]).toEqual([1, 4]);
  });

  it("draws a barre as a bar, the dots it holds left out", () => {
    const { chord, position } = diagramOf({ frets: [1, 1, 3, 3, 3, 1], fingers: [1, 1, 2, 3, 4, 1], baseFret: 3, barres: [1] }, "C");
    expect(chord.barres).toEqual([{ fromString: 6, toString: 1, fret: 1 }]);
    expect(chord.fingers).toEqual([
      [4, 3, "2"],
      [3, 3, "3"],
      [2, 3, "4"],
    ]);
    expect(position).toBe(3);
  });

  it("shows more frets for a wide fingering", () => {
    expect(diagramOf({ frets: [1, 5, 0, 0, 0, 0], baseFret: 1, barres: [] }, "").frets).toBe(5);
  });
});
