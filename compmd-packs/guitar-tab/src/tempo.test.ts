import { readFileSync } from "node:fs";
import { join } from "node:path";
import { importer, Settings } from "@comp-markdown/guitar-player";
import { describe, expect, it } from "vitest";
import { DEFAULT_TEMPO, givesTempo, setTempo } from "./tempo.ts";

const scoreOf = (tex: string) => {
  const reader = new importer.AlphaTexImporter();
  reader.initFromString(tex, new Settings());
  return reader.readScore();
};

const song = (name: string) => new Uint8Array(readFileSync(join(import.meta.dirname, "..", "songs", name)));

describe("a score's tempo", () => {
  it("is the source's own in alphaTex with \\tempo, even 120, which alphaTab gives one without", () => {
    expect(givesTempo('\\title "x"\n\\tempo 120\n.\n0.6.4 |')).toBe(true);
    expect(givesTempo('\\title "x"\n.\n0.6.4 |')).toBe(false);
  });

  it("is a Guitar Pro file's own, and a MusicXML file's when it marks one", () => {
    expect(givesTempo(song("greensleeves.gp"))).toBe(true);
    expect(givesTempo(song("pentatonic.musicxml"))).toBe(false);
    const marked = '<?xml version="1.0"?><score-partwise><measure><sound tempo="72"/></measure></score-partwise>';
    expect(givesTempo(new TextEncoder().encode(marked))).toBe(true);
  });

  it("is set from the start, where alphaTab reads and draws it", () => {
    const score = scoreOf('\\title "x"\n.\n0.6.4 2.5.4 |');
    setTempo(score, DEFAULT_TEMPO);
    expect(score.tempo).toBe(100);
  });
});
