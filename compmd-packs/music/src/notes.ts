// The piano's 88 notes from the 30 the pack ships: each note it ships is decoded, and each note between is its
// neighbour resampled a semitone up or down, so the whole keyboard plays from a third of the sound font.
import { PIANO } from "./piano.ts";

/** abcjs's names of the piano's keys, A0 to C8, as its sound fonts name their files. */
export const KEYS: readonly string[] = (() => {
  const names = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  return Array.from({ length: 88 }, (_, key) => {
    const midi = key + 21;
    return `${names[midi % 12] ?? ""}${String(Math.floor(midi / 12) - 1)}`;
  });
})();

/** For each key, the key whose recording plays it, and how many semitones it is shifted: the nearest one shipped. */
export function sourcesOf(shipped: ReadonlySet<string>): Map<string, { from: string; semitones: number }> {
  const sources = new Map<string, { from: string; semitones: number }>();
  KEYS.forEach((name, key) => {
    for (const semitones of [0, 1, -1, 2, -2]) {
      const from = KEYS[key - semitones];
      if (from !== undefined && shipped.has(from)) {
        sources.set(name, { from, semitones });
        return;
      }
    }
  });
  return sources;
}

/**
 * `samples` played `semitones` higher (lower when negative), by reading them faster (slower) with linear
 * interpolation: as a sampler shifts a recording, its length changing with its pitch.
 */
export function resample(samples: Float32Array, semitones: number): Float32Array<ArrayBuffer> {
  const rate = 2 ** (semitones / 12);
  const shifted = new Float32Array(Math.floor(samples.length / rate));
  for (let index = 0; index < shifted.length; index += 1) {
    const at = index * rate;
    const before = Math.floor(at);
    const weight = at - before;
    shifted[index] = (samples[before] ?? 0) * (1 - weight) + (samples[before + 1] ?? 0) * weight;
  }
  return shifted;
}

/** The bytes of `base64`. */
function bytesOf(base64: string): ArrayBuffer {
  const text = atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) bytes[index] = text.charCodeAt(index);
  return bytes.buffer;
}

/** `buffer` shifted `semitones`, every channel. */
function shifted(context: BaseAudioContext, buffer: AudioBuffer, semitones: number): AudioBuffer {
  if (semitones === 0) return buffer;
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, channel) => resample(buffer.getChannelData(channel), semitones));
  const result = context.createBuffer(channels.length, channels[0]?.length ?? 1, buffer.sampleRate);
  channels.forEach((samples, channel) => {
    result.copyToChannel(samples, channel);
  });
  return result;
}

/** The whole piano, each key's sound decoded in `context`, by its name. */
export async function piano(context: BaseAudioContext): Promise<Map<string, AudioBuffer>> {
  const decoded = new Map(await Promise.all(Object.entries(PIANO).map(async ([name, base64]) => [name, await context.decodeAudioData(bytesOf(base64))] as const)));
  const keys = new Map<string, AudioBuffer>();
  for (const [name, { from, semitones }] of sourcesOf(new Set(decoded.keys()))) {
    const recording = decoded.get(from);
    if (recording !== undefined) keys.set(name, shifted(context, recording, semitones));
  }
  return keys;
}
