// The host styles: each listed one is a file of the folder, which gives a box's controls their look, and a style's URL
// is in the folder a host serves.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HOST_STYLES, hostStyleOf, hostStyleUrl } from "./host-styles.ts";

describe("the host styles", () => {
  it("are each a file of host-styles/, the reference first", () => {
    const files = readdirSync(join(import.meta.dirname, "host-styles"));
    expect(HOST_STYLES[0].id).toBe("reference");
    for (const { id } of HOST_STYLES) expect(files).toContain(`${id}.css`);
  });

  it("are named by their id", () => {
    expect(hostStyleOf("sketch")).toBe("sketch");
    expect(hostStyleOf("tokens")).toBeUndefined();
    expect(hostStyleOf(undefined)).toBeUndefined();
  });

  it("each give a box's controls a look of their own, but for the unstyled one, which keeps the renderer's", () => {
    const controls = ["--compmd-control-background", "--compmd-control-color", "--compmd-control-border"];
    for (const { id } of HOST_STYLES) {
      const css = readFileSync(join(import.meta.dirname, "host-styles", `${id}.css`), "utf8");
      for (const property of controls) expect(css.includes(`${property}:`), `${id} sets ${property}`).toBe(id !== "unstyled");
    }
  });

  it("are each at a URL in the folder a host serves", () => {
    expect(hostStyleUrl("http://127.0.0.1:4000/host-styles/", "github")).toBe("http://127.0.0.1:4000/host-styles/github.css");
  });
});
