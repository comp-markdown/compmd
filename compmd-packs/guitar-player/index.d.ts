// The module's types: alphaTab's core, as `@coderline/alphatab/core` declares it, and what the pack adds. A pack that
// imports this one has the types when it has `@coderline/alphatab` as a devDependency, as the module bundles it.
import type { synth } from "@coderline/alphatab/core";

export * from "@coderline/alphatab/core";

/**
 * A synth on the frame's thread, its SoundFont loaded: it resolves once the synth can play a MIDI file it is given, and
 * rejects if alphaTab can't read the SoundFont. Its audio context starts suspended; `play()`, called in the reader's
 * click, resumes it, as browsers require.
 */
export declare function frameSynth(): Promise<synth.AlphaSynth>;

/** The Sonivox SoundFont's bytes, decoded once per frame. */
export declare function soundFont(): Uint8Array<ArrayBuffer>;
