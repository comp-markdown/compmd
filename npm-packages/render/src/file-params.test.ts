import { describe, expect, it } from "vitest";
import { fileParamsOf, fileSources, isFileDetails } from "./file-params.ts";
import type { ExpandedNode, ExpandedParam } from "./tree.ts";

const src = (value: unknown, marks: Partial<ExpandedParam> = {}): ExpandedParam => ({ key: "src", breakpoint: null, value, destination: "file", ...marks });

describe("fileParamsOf", () => {
  it("takes the marked params for every width, with their marks", () => {
    expect(
      fileParamsOf([
        src("@acme/kit@1.0.0/sample.pdf", { pack: true, accept: ["application/pdf"] }),
        src("./wide.pdf", { breakpoint: "wide" }),
        { key: "title", breakpoint: null, value: "x" },
        src(7),
      ]),
    ).toEqual([{ key: "src", url: "@acme/kit@1.0.0/sample.pdf", destination: "file", pack: true, accept: ["application/pdf"], read: true }]);
  });
});

describe("fileSources", () => {
  it("finds the uses' file params in slots, a code renderer's params and an example's document", () => {
    const nodes: ExpandedNode[] = [
      { type: "componentContainer", name: "tabs", params: [], children: [{ type: "componentLeaf", name: "embed-pdf", params: [src("./minutes.pdf")] }] },
      { type: "code", lang: "alphatex", value: "", component: { name: "guitar-tab", params: [src("./intro.gp5")] } },
      { type: "code", lang: "compmd", value: "", document: { type: "root", children: [{ type: "componentLeaf", name: "embed-file", params: [src("./budget.xlsx", { read: false })] }] } },
    ];
    expect(fileSources(nodes).map((param) => [param.url, param.read])).toEqual([
      ["./minutes.pdf", true],
      ["./intro.gp5", true],
      ["./budget.xlsx", false],
    ]);
  });
});

describe("isFileDetails", () => {
  it("takes a file's details, and nothing else", () => {
    expect(isFileDetails({ name: "a.pdf", type: "application/pdf", size: 3, modified: "2026-12-07T10:00:00Z" })).toBe(true);
    expect(isFileDetails({ name: "a.pdf", type: "application/pdf", size: 3, modified: null })).toBe(true);
    expect(isFileDetails({ name: "a.csv", type: "text/csv", size: null, modified: null })).toBe(true);
    for (const other of [null, "a.pdf", { name: "a.pdf", type: "", size: "3", modified: null }, { name: "a.pdf", type: "", size: 3 }]) expect(isFileDetails(other)).toBe(false);
  });
});
