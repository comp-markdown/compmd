// @vitest-environment node
// The root a page's sheets go to, where the browser's globals aren't: a site's build renders its pages in happy-dom's
// `Window`, from Node.

import { Window } from "happy-dom";
import { describe, expect, it } from "vitest";
import { styleRootOf } from "./styles.ts";

/** A document of happy-dom's, made in Node, typed as the DOM's. */
const documentOutsideBrowser = (): Document => new Window().document as unknown as Document;

describe("the root a node is styled in, outside a browser", () => {
  it("is its document", () => {
    const document = documentOutsideBrowser();
    const container = document.body.appendChild(document.createElement("div"));
    expect(styleRootOf(container)).toBe(document);
  });

  it("is the shadow root it is in", () => {
    const document = documentOutsideBrowser();
    const shadow = document.body.appendChild(document.createElement("div")).attachShadow({ mode: "open" });
    const container = shadow.appendChild(document.createElement("div"));
    expect(styleRootOf(container)).toBe(shadow);
  });
});
