// @comp-markdown/guitar-player: alphaTab's core, as its `@coderline/alphatab/core` entry gives it, with the Sonivox
// SoundFont and a synth on the frame's thread, for the packs that play guitar (docs/music-playback.md).
export * from "@coderline/alphatab/core";
export { frameSynth } from "./frame-synth.ts";
export { soundFont } from "./sound-font.ts";
