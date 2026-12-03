// What the extension declares of the drawing in `initialize` ([a document drawn in the editor], decision 3): the
// primitives VS Code draws, and that it takes the server's refreshes. Declared as a feature of the language client,
// which fills in the client's capabilities before it starts.
//
// [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

import type { ClientCapabilities, StaticFeature } from "vscode-languageclient/node";
import { primitivesDrawn } from "./decorations.ts";

/** The client's `experimental.compmd.drawing`: the primitives, hiding by CSS only when `hiding` is on (decision 8). */
export function drawingCapability(hiding: boolean): { primitives: string[]; refreshSupport: true } {
  return { primitives: primitivesDrawn(hiding), refreshSupport: true };
}

/** A feature that declares the drawing, with hiding when `hiding()` says so as the client starts (or restarts). */
export function drawingFeature(hiding: () => boolean): StaticFeature {
  return {
    fillClientCapabilities(capabilities: ClientCapabilities): void {
      const experimental = (capabilities.experimental ?? {}) as Record<string, unknown>;
      capabilities.experimental = { ...experimental, compmd: { drawing: drawingCapability(hiding()) } };
    },
    initialize(): void {},
    getState: () => ({ kind: "static" }),
    clear(): void {},
  };
}
