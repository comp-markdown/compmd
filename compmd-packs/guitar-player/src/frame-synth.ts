// alphaTab's synth, alphaSynth, made on the frame's thread: alphaTab makes it in a web worker, which a strict frame
// can't start (docs/music-playback.md, decision 1). Its output is the Web Audio script processor, which alphaTab's core
// exports, though its types leave it out.
import { synth } from "@coderline/alphatab/core";
import { soundFont } from "./sound-font.ts";

/** alphaTab's `synth` namespace as its module has it, with the output its types leave out. */
type SynthExports = typeof synth & { AlphaSynthScriptProcessorOutput: new () => synth.ISynthOutput };

/** How much sound the synth keeps ahead of the output, in milliseconds: alphaTab's own player's default. */
const BUFFER_TIME = 500;

/**
 * A synth on the frame's thread, its SoundFont loaded: it resolves once the synth can play a MIDI file it is given, and
 * rejects if alphaTab can't read the SoundFont. Its audio context starts suspended; `play()`, called in the reader's
 * click, resumes it, as browsers require.
 *
 * @example
 * const player = await frameSynth();
 * player.loadMidiFile(midi);
 * button.onclick = () => player.play();
 */
export function frameSynth(): Promise<synth.AlphaSynth> {
  const output = new (synth as SynthExports).AlphaSynthScriptProcessorOutput();
  const player = new synth.AlphaSynth(output, BUFFER_TIME);
  return new Promise<synth.AlphaSynth>((resolve, reject) => {
    player.soundFontLoaded.on(() => {
      resolve(player);
    });
    player.soundFontLoadFailed.on((error) => {
      player.destroy();
      reject(error);
    });
    player.loadSoundFont(soundFont(), false);
  });
}
