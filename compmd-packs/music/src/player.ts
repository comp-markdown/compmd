// Playing a tune offline. abcjs's synth fetches each note's sound from a URL, which a strict frame refuses; the pack
// puts the whole piano in the synth's note cache first, every instrument played on it, so the synth fetches nothing.
// The reader starts it: a browser lets audio start from a click in the frame it happens in.
import { synth, type TuneObject } from "abcjs";
import soundsCache from "abcjs/src/synth/sounds-cache.js";
import { piano } from "./notes.ts";

/** The instrument name of percussion, which abcjs gives a drum track; its General MIDI names are the others. */
const PERCUSSION = "percussion";

/** The frame's audio, made on the first play, and the cache filled once in it. */
let audio: { context: AudioContext; filled: Promise<void> } | undefined;

/** Puts every key of the piano in the synth's cache, for each instrument abcjs names. */
async function fillCache(context: AudioContext): Promise<void> {
  const keys = await piano(context);
  const notes = Object.fromEntries([...keys].map(([name, audioBuffer]) => [name, Promise.resolve({ instrument: "acoustic_grand_piano", name, status: "cached", audioBuffer })]));
  for (const instrument of [...synth.instrumentIndexToName, PERCUSSION]) soundsCache[instrument] = notes;
}

/**
 * The frame's audio context, resumed, with the piano in the synth's cache. Called from the reader's click: the
 * context is made and resumed in it, before anything waits.
 */
export function audioContext(): Promise<AudioContext> {
  if (audio === undefined) {
    const context = new AudioContext();
    synth.registerAudioContext(context);
    audio = { context, filled: fillCache(context) };
  }
  const { context, filled } = audio;
  return Promise.all([context.resume(), filled]).then(() => context);
}

/** A tune playing: `stop` ends it, and `ended` resolves once it has played to its end or been stopped. */
export interface Performance {
  stop(): void;
  ended: Promise<void>;
}

/** Plays `tune` from its start. */
export async function play(tune: TuneObject): Promise<Performance> {
  const context = await audioContext();
  const buffer = new synth.CreateSynth();
  await buffer.init({ visualObj: tune, audioContext: context });
  const { duration } = await buffer.prime();
  buffer.start();
  let finish: () => void = () => undefined;
  const ended = new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, duration * 1000);
    finish = () => {
      clearTimeout(timer);
      buffer.stop();
      resolve();
    };
  });
  return { stop: finish, ended };
}
