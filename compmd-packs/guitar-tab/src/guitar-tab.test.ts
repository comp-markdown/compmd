// The component's settings for alphaTab. The component itself is the browser test's (`test/page.test.ts`): alphaTab
// refuses to start outside a browser, happy-dom among them.
import { FontFileFormat } from "@comp-markdown/guitar-player";
import { describe, expect, it } from "vitest";
import { bytesOf, inkOf, linesOf, settingsOf } from "./guitar-tab.ts";

describe("guitar-tab's settings", () => {
  it("draws the notes in the page's text colour, the lines lighter, in each scheme", () => {
    expect(inkOf("light")).not.toBe(inkOf("dark"));
    expect(linesOf("light")).not.toBe(linesOf("dark"));
    const { display } = settingsOf("dark", "blob:font");
    expect(display?.resources).toMatchObject({ mainGlyphColor: inkOf("dark"), staffLineColor: linesOf("dark"), secondaryGlyphColor: `${inkOf("dark")}66` });
  });

  it("runs alphaTab with no worker, no player and no logging, its font from the URL it is given", () => {
    const { core, player } = settingsOf("light", "blob:font");
    expect(core).toMatchObject({ useWorkers: false, enableLazyLoading: false, logLevel: "none" });
    expect(core?.smuflFontSources).toEqual(new Map([[FontFileFormat.Woff2, "blob:font"]]));
    expect(player?.playerMode).toBe("disabled");
  });

  it("reads a base64 data: URL's bytes", () => {
    expect([...bytesOf("data:font/woff2;base64,d09GMg==")]).toEqual([0x77, 0x4f, 0x46, 0x32]);
  });
});
