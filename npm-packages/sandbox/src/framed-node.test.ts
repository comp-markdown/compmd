// @vitest-environment happy-dom
import type { ExpandedParam, ExpandedUse } from "@compmd/render";
import { describe, expect, it } from "vitest";
import { framedNode } from "./framed-node.ts";

const param = (key: string, value: unknown): ExpandedParam => ({ key, breakpoint: null, value });

const leaf = (params: ExpandedParam[]): ExpandedUse => ({ type: "componentLeaf", name: "mermaid", params, fallback: [] });

/** The params the frame gets of a use with `params`, in a box that runs left to right. */
const framed = (params: ExpandedParam[]) => {
  const box = document.createElement("div");
  return (framedNode(leaf(params), box) as { params: ExpandedParam[] }).params.map(({ key, value }) => [key, value]);
};

describe("framedNode", () => {
  it("gives the frame its own params and how its content sits in the box, not the box's size", () => {
    expect(framed([param("code", "graph LR"), param("object-fit", "cover"), param("max-width", "30rem")])).toEqual([
      ["code", "graph LR"],
      ["object-fit", "cover"],
      ["dir", "ltr"],
    ]);
  });

  it("tells the frame that the author sized the box, with a width of all of it", () => {
    expect(framed([param("code", "graph LR"), param("height", "6rem")])).toEqual([
      ["code", "graph LR"],
      ["width", "100%"],
      ["dir", "ltr"],
    ]);
    expect(framed([param("width", "auto")])).toEqual([["dir", "ltr"]]);
  });
});
