// The component's settings for alphaTab. The component itself is the browser test's (`test/page.test.ts`): alphaTab
// refuses to start outside a browser, happy-dom among them.
import { FontFileFormat, importer, Settings } from "@comp-markdown/guitar-player";
import { describe, expect, it, vi } from "vitest";
import { accentOf, bytesOf, colourOf, inkOf, linesOf, settingsOf, setUpPlaying } from "./guitar-tab.ts";

const scoreOf = (tex: string) => {
  const reader = new importer.AlphaTexImporter();
  reader.initFromString(tex, new Settings());
  return reader.readScore();
};

describe("guitar-tab's settings", () => {
  it("draws the notes in the page's text colour, the lines lighter, in each scheme", () => {
    expect(inkOf("light")).not.toBe(inkOf("dark"));
    expect(linesOf("light")).not.toBe(linesOf("dark"));
    const { display } = settingsOf("dark", "blob:font");
    expect(display?.resources).toMatchObject({ mainGlyphColor: inkOf("dark"), staffLineColor: linesOf("dark"), secondaryGlyphColor: `${inkOf("dark")}66` });
  });

  it("runs alphaTab with no worker and no logging, its font from the URL it is given", () => {
    const { core } = settingsOf("light", "blob:font");
    expect(core).toMatchObject({ useWorkers: false, enableLazyLoading: false, logLevel: "none" });
    expect(core?.smuflFontSources).toEqual(new Map([[FontFileFormat.Woff2, "blob:font"]]));
  });

  it("starts the player off, to be given its synth, with a cursor that neither scrolls nor answers clicks", () => {
    expect(settingsOf("light", "blob:font").player).toEqual({ playerMode: "disabled", enableCursor: true, enableUserInteraction: false, scrollMode: "off" });
  });

  it("marks the playing in the colour the document gives, or in the scheme's blue for none or one the browser can't read", () => {
    vi.stubGlobal("CSS", { supports: (_property: string, value: string) => value === "tomato" });
    try {
      expect([colourOf("tomato", "light"), colourOf("tomatoe", "dark"), colourOf(null, "light")]).toEqual(["tomato", "#4493f8", "#0969da"]);
    } finally {
      vi.unstubAllGlobals();
    }
    expect([accentOf("light"), accentOf("dark")]).toEqual(["#0969da", "#4493f8"]);
  });

  it("sets a score up to play on the chosen sound, at 100 beats a minute when its source gives no tempo", () => {
    const tex = '\\title "x"\n.\n0.6.4 2.5.4 |';
    const score = scoreOf(tex);
    setUpPlaying(score, tex, "piano");
    expect([score.tempo, score.tracks[0]?.playbackInfo.program]).toEqual([100, 0]);
    const marked = `\\title "x"\n\\tempo 120\n.\n0.6.4 2.5.4 |`;
    const own = scoreOf(marked);
    const program = own.tracks[0]?.playbackInfo.program;
    setUpPlaying(own, marked, null);
    expect([own.tempo, own.tracks[0]?.playbackInfo.program]).toEqual([120, program]);
  });

  it("reads a base64 data: URL's bytes", () => {
    expect([...bytesOf("data:font/woff2;base64,d09GMg==")]).toEqual([0x77, 0x4f, 0x46, 0x32]);
  });
});
