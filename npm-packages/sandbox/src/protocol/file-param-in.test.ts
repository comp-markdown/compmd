import { describe, expect, it } from "vitest";
import { fileParamIn } from "./file-param-in.ts";
import { fileKeyOf, fileParamOfKey } from "./messages.ts";

const SRC = { key: "src", url: "./minutes.pdf", destination: "file", pack: false, read: true };

describe("fileParamIn", () => {
  it("reads a file param of the protocol's shape, and nothing beside it", () => {
    expect(fileParamIn({ ...SRC, accept: ["application/pdf"], extra: 1 })).toEqual({ ...SRC, accept: ["application/pdf"] });
    expect(fileParamIn(SRC)).toEqual(SRC);
  });

  it("refuses anything else", () => {
    for (const other of [null, "src", { ...SRC, url: 7 }, { ...SRC, destination: "image" }, { ...SRC, pack: "no" }, { ...SRC, read: 1 }, { ...SRC, accept: [1] }, { ...SRC, accept: ".pdf" }]) expect(fileParamIn(other)).toBeUndefined();
  });
});

describe("fileKeyOf", () => {
  it("keeps what decides the answer, and gives the param back but its key", () => {
    const param = { key: "src", url: "./a.pdf", destination: "file" as const, pack: true, read: false, accept: [".pdf"] };
    expect(fileKeyOf(param)).toBe(fileKeyOf({ ...param, key: "other" }));
    expect(fileKeyOf(param)).not.toBe(fileKeyOf({ ...param, accept: [".gp5"] }));
    expect(fileParamOfKey(fileKeyOf(param))).toEqual({ ...param, key: "" });
    const without = { key: "src", url: "./a.pdf", destination: "file" as const, pack: true, read: false };
    expect(fileParamOfKey(fileKeyOf(without))).toEqual({ ...without, key: "" });
  });
});
