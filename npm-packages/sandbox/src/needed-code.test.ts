import type { ExpandedNode } from "@compmd/render";
import { describe, expect, it } from "vitest";
import { componentNames, neededCode } from "./needed-code.ts";
import type { ComponentCode } from "./protocol/messages.ts";

const use = (name: string, fallback: ExpandedNode[] = []): ExpandedNode => ({ type: "componentLeaf", name, params: [], fallback });

describe("the code a use's frame needs", () => {
  it("is of the components the use holds, at any depth, and those that render its code blocks", () => {
    const block = { type: "code", value: "graph LR", lang: "mermaid", component: use("mermaid") } as unknown as ExpandedNode;
    expect([...componentNames([use("card", [use("rating"), block])])].sort()).toEqual(["card", "mermaid", "rating"]);
  });

  it("keeps what every other component is, without its code", () => {
    const card: ComponentCode = { name: "card", level: "strict", binding: "plain", code: "export default () => {};" };
    const chart: ComponentCode = { name: "chart", level: "strict", pack: "@kit/chart", print: "fallback", module: { url: "/chart.js", integrity: "sha384-x" } };
    expect(neededCode([card, chart], new Set(["card"]))).toEqual([card, { name: "chart", level: "strict", pack: "@kit/chart", print: "fallback" }]);
  });
});
