import { describe, expect, it } from "vitest";
import type { ClientCapabilities } from "vscode-languageclient/node";
import { drawingCapability, drawingFeature } from "./capability.ts";

describe("drawingFeature", () => {
  it("declares the primitives and refreshes in the capabilities' experimental, keeping what is there", () => {
    const capabilities: ClientCapabilities = { experimental: { other: true } };
    drawingFeature(() => true).fillClientCapabilities(capabilities);
    expect(capabilities.experimental).toEqual({ other: true, compmd: { drawing: drawingCapability(true) } });
  });

  it("reads hiding as the client starts, so a restart declares the setting's new value", () => {
    let hiding = true;
    const feature = drawingFeature(() => hiding);
    const declared = () => {
      const capabilities: ClientCapabilities = {};
      feature.fillClientCapabilities(capabilities);
      return (capabilities.experimental as { compmd: { drawing: { primitives: string[] } } }).compmd.drawing.primitives;
    };
    expect(declared()).toContain("hide");
    hiding = false;
    expect(declared()).not.toContain("hide");
  });
});
