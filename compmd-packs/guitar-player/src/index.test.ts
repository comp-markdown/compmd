// The published declarations (`index.d.ts`) say what the module exports: `tsc` checks that the module's exports fit
// them, so a change to one without the other fails the lint.
import { describe, expect, it } from "vitest";
import type * as Declared from "../index.d.ts";
import * as module from "./index.ts";

describe("the module", () => {
  it("exports what index.d.ts declares: alphaTab's core, frameSynth and soundFont", () => {
    const declared: typeof Declared = module;
    expect([typeof declared.AlphaTabApi, typeof declared.frameSynth, typeof declared.soundFont]).toEqual(["function", "function", "function"]);
  });
});
