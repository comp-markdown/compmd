// Playing a sheet's alphaTex offline, on the synth of the library pack the guitar packs share, made on the frame's
// thread (docs/music-playback.md, decision 1). alphaTab reads the alphaTex without drawing it and its MIDI generator
// writes the strums; as the synth plays, its position names the beat playing (`tickLookup.findBeat`), its bar and its
// place in the bar (decision 2). The reader starts it: a browser lets audio start from a click in its frame.
import { frameSynth, importer, midi, Settings, type synth } from "@comp-markdown/guitar-player";

/** The frame's synth, made on the first play: one SoundFont read, for every sheet the frame plays. */
let shared: synth.AlphaSynth | undefined;

/** The beat playing: its bar, from 0, and its place in the bar, from 0. */
export interface BeatPlace {
  readonly bar: number;
  readonly beat: number;
}

/** The MIDI file alphaTab makes of `tex`, and what names the beat at a tick of it. */
export interface SheetMidi {
  readonly file: midi.MidiFile;
  readonly beatAt: (tick: number) => BeatPlace | undefined;
}

/** `tex` as MIDI. */
export function midiOf(tex: string): SheetMidi {
  const settings = new Settings();
  const reader = new importer.AlphaTexImporter();
  reader.initFromString(tex, settings);
  const file = new midi.MidiFile();
  const generator = new midi.MidiFileGenerator(reader.readScore(), settings, new midi.AlphaSynthMidiFileHandler(file));
  generator.generate();
  const tracks = new Set([0]);
  return {
    file,
    beatAt: (tick) => {
      const found = generator.tickLookup.findBeat(tracks, tick);
      return found === null ? undefined : { bar: found.beat.voice.bar.index, beat: found.beat.index };
    },
  };
}

/** A sheet playing: `stop` ends it, and `ended` resolves once it has played to its end or been stopped. */
export interface Performance {
  stop(): void;
  ended: Promise<void>;
}

/** Plays `sheet` from its start, telling `at` each beat as the synth reaches it. */
export function play(sheet: SheetMidi, at: (beat: BeatPlace) => void): Performance {
  const player = (shared ??= frameSynth());
  player.stop();
  player.loadMidiFile(sheet.file);
  let last: BeatPlace | undefined;
  let finish: () => void = () => undefined;
  const ended = new Promise<void>((resolve) => {
    const stops = [
      player.positionChanged.on(({ currentTick }) => {
        const beat = sheet.beatAt(currentTick);
        if (beat === undefined || (beat.bar === last?.bar && beat.beat === last.beat)) return;
        last = beat;
        at(beat);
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
