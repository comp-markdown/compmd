import { describe, expect, it } from "vitest";
import { controlsOf } from "./control-params.ts";
import type { ExpandedParam } from "./tree.ts";

const param = (key: string, value: unknown, breakpoint: string | null = null): ExpandedParam => ({ key, breakpoint, value });

describe("controlsOf", () => {
  it("reads the list the processor writes", () => {
    expect(controlsOf([param("controls", ["zoom", "expand"])])).toEqual({ zoom: true, expand: true, start: "fit" });
    expect(controlsOf([param("controls", ["expand"])])).toEqual({ zoom: false, expand: true, start: "fit" });
  });

  it("gives none for an empty list, false, or no param", () => {
    expect(controlsOf([param("controls", [])])).toBeUndefined();
    expect(controlsOf([param("controls", false)])).toBeUndefined();
    expect(controlsOf([param("padding", "m")])).toBeUndefined();
  });

  it("reads the flag as both", () => {
    expect(controlsOf([param("controls", true)])).toEqual({ zoom: true, expand: true, start: "fit" });
  });

  it("starts the view fitted unless zoom says natural", () => {
    expect(controlsOf([param("controls", ["zoom"])])?.start).toBe("fit");
    expect(controlsOf([param("controls", ["zoom"]), param("zoom", "fit")])?.start).toBe("fit");
    expect(controlsOf([param("controls", ["zoom"]), param("zoom", "natural")])?.start).toBe("natural");
  });

  it("ignores a breakpoint, which neither param takes", () => {
    expect(controlsOf([param("controls", ["zoom"], "md")])).toBeUndefined();
  });
});
