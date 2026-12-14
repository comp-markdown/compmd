// The frame documents' content security policies (docs/running-components-in-the-sandbox.md, Q3). A strict frame's
// is fixed: no network, no frames. A permissive frame's first policy leaves out the network directives and nested
// frames, and the frame adds a second one with its pack's origins and `strict.html` next to it (`narrowed`) before any
// component loads; a browser enforces both, so the second only narrows.

import { createHash } from "node:crypto";
import { withSource } from "../frame/source.ts";

/**
 * The directives both documents start with: scripts from the frames' origin and the import map, WebAssembly compiled
 * from bytes (the packs that are WebAssembly, graphviz and jq: docs/first-components.md, decision 11), styles, no
 * objects. WebAssembly reaches only what the frame's scripts reach (docs/webassembly-in-the-frames.md).
 */
function common(importMap: string): string[] {
  const hash = createHash("sha256").update(importMap).digest("base64");
  return [`script-src 'self' blob: 'wasm-unsafe-eval' 'sha256-${hash}'`, "style-src 'self' 'unsafe-inline'", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "worker-src 'none'"];
}

/**
 * `strict.html`'s policy, with `importMap` allowed by its hash: no requests anywhere, images only as `data:` and
 * `blob:`, fonts from the frames' origin and as `blob:` (a document's own, whose files the host gives), and no nested
 * frames. With `source`, where the host serves the frames
 * and the packs (`frameSource`), each is named beside each `'self'`.
 */
export function strictPolicy(importMap: string, source?: string | readonly string[]): string {
  const policy = ["default-src 'none'", ...common(importMap), "img-src data: blob:", "font-src 'self' blob:", "frame-src 'none'"].join("; ");
  return withSource(policy, source);
}

/**
 * `player.html`'s policy (docs/embeds-under-the-host-policy.md, decision 3): its script from the frames' origin, no
 * other request, and frames of a web page's address, the provider's page its parent sends it. Its policy isn't the
 * guard (decision 4): the host's checks of the page are. With `source`, it is named beside `'self'`.
 */
export function playerPolicy(source?: string | readonly string[]): string {
  return withSource(["default-src 'none'", "script-src 'self'", "frame-src https: http:", "base-uri 'none'", "form-action 'none'"].join("; "), source);
}

/**
 * `permissive.html`'s first policy: as a strict frame's, without the network directives and nested frames, which the
 * frame's second policy gives.
 */
export function permissivePolicy(importMap: string, source?: string | readonly string[]): string {
  return withSource(common(importMap).join("; "), source);
}
