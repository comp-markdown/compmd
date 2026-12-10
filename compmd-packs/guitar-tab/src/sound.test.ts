import { importer, model, Settings } from "@comp-markdown/guitar-player";
import { describe, expect, it } from "vitest";
import { PROGRAMS, setSound } from "./sound.ts";

const scoreOf = (tex: string) => {
  const reader = new importer.AlphaTexImporter();
  reader.initFromString(tex, new Settings());
  return reader.readScore();
};

describe("a score's sound", () => {
  it("is the piano or the steel-string guitar, General MIDI's programs 0 and 25", () => {
    expect(PROGRAMS).toEqual({ piano: 0, guitar: 25 });
  });

  it("plays every track on the chosen instrument, and every change of instrument in it", () => {
    const score = scoreOf('\\track "Lead" \\instrument 30\n.\n0.6.4 {instrument 40} 2.5.4 |');
    setSound(score, "guitar");
    expect(score.tracks[0]?.playbackInfo.program).toBe(25);
    const changes = score.tracks[0]?.staves[0]?.bars[0]?.voices[0]?.beats.flatMap((beat) => beat.automations.filter((automation) => automation.type === model.AutomationType.Instrument));
    expect(changes?.map((automation) => automation.value)).toEqual([25]);
  });

  it("leaves a drum track alone", () => {
    const score = scoreOf('\\track "Drums" \\instrument 30\n.\n0.6.4 |');
    const staff = score.tracks[0]?.staves[0];
    if (staff !== undefined) staff.isPercussion = true;
    const program = score.tracks[0]?.playbackInfo.program;
    setSound(score, "piano");
    expect(score.tracks[0]?.isPercussion).toBe(true);
    expect(score.tracks[0]?.playbackInfo.program).toBe(program);
  });
});
