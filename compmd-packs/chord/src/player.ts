// Playing a chord's alphaTex offline, on the synth of the library pack the guitar packs share, made on the frame's
// thread (docs/music-playback.md, decision 1). alphaTab reads the alphaTex without drawing it, its MIDI generator writes
// the strum, and the synth reports each note as it sounds. The reader starts it: a browser lets audio start from a
// click in the frame it happens in.
import { frameSynth, importer, midi, Settings, synth } from "@comp-markdown/guitar-player";

/** The frame's synth, made on the first play: one SoundFont read, for every chord the frame plays. */
let shared: synth.AlphaSynth | undefined;

/** The MIDI file alphaTab makes of `tex`. */
export function midiOf(tex: string): midi.MidiFile {
  const settings = new Settings();
  const reader = new importer.AlphaTexImporter();
  reader.initFromString(tex, settings);
  const file = new midi.MidiFile();
  new midi.MidiFileGenerator(reader.readScore(), settings, new midi.AlphaSynthMidiFileHandler(file)).generate();
  return file;
}

/** A chord playing: `stop` ends it, and `ended` resolves once it has rung out or been stopped. */
export interface Performance {
  stop(): void;
  ended: Promise<void>;
}

/** Plays `tex` from its start, telling `sounding` each key as the synth plays it. */
export function play(tex: string, sounding: (key: number) => void): Performance {
  const player = (shared ??= frameSynth());
  player.stop();
  player.midiEventsPlayedFilter = [midi.MidiEventType.NoteOn];
  player.loadMidiFile(midiOf(tex));
  let finish: () => void = () => undefined;
  const ended = new Promise<void>((resolve) => {
    const stops = [
      player.midiEventsPlayed.on(({ events }) => {
        for (const event of events) if (event instanceof midi.NoteOnEvent && event.noteVelocity > 0) sounding(event.noteKey);
      }),
      player.finished.on(() => {
        finish();
      }),
    ];
    finish = () => {
      for (const stop of stops) stop();
      player.stop();
      resolve();
    };
  });
  player.play();
  return {
    stop: () => {
      finish();
    },
    ended,
  };
}
