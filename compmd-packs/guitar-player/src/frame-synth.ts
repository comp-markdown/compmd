// alphaTab's synth, alphaSynth, made on the frame's thread: alphaTab makes it in a web worker, which a strict frame
// can't start (docs/music-playback.md, decision 1). Its output is the Web Audio script processor, which alphaTab's core
// exports, though its types leave it out. alphaSynth reads a SoundFont's index as it loads it, at once, so the synth
// is made ready to play: alphaTab's own player asks for one that way (`createWorkerPlayer`), with nothing to wait for.
import { synth } from "@coderline/alphatab/core";
import { soundFont } from "./sound-font.ts";

/** alphaTab's `synth` namespace as its module has it, with the output its types leave out. */
type SynthExports = typeof synth & { AlphaSynthScriptProcessorOutput: new () => synth.ISynthOutput };

/** How much sound the synth keeps ahead of the output, in milliseconds: alphaTab's own player's default. */
const BUFFER_TIME = 500;

/**
 * A synth on the frame's thread, its SoundFont loaded, ready to play a MIDI file it is given. Its audio context starts
 * suspended; `play()`, called in the reader's click, resumes it, as browsers require.
 *
 * @throws Error when alphaTab can't read the SoundFont.
 *
 * @example
 * const player = frameSynth();
 * player.loadMidiFile(midi);
 * button.onclick = () => player.play();
 */
export function frameSynth(): synth.AlphaSynth {
  const output = new (synth as SynthExports).AlphaSynthScriptProcessorOutput();
  const player = new synth.AlphaSynth(output, BUFFER_TIME);
  // What alphaSynth reported as it loaded, before `loadSoundFont` returns.
  const report: { loaded: boolean; failure?: unknown } = { loaded: false };
  const stops = [
    player.soundFontLoaded.on(() => {
      report.loaded = true;
    }),
    player.soundFontLoadFailed.on((error) => {
      report.failure = error;
    }),
  ];
  player.loadSoundFont(soundFont(), false);
  for (const stop of stops) stop();
  const { loaded, failure } = report;
  if (!loaded) {
    player.destroy();
    throw failure instanceof Error ? failure : new Error(`alphaTab couldn't read the SoundFont: ${String(failure)}`);
  }
  return player;
}
