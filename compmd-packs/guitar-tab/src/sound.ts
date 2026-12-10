// The instrument a score plays on: the file's own, or the one the author chose, a General MIDI program of the
// SoundFont the guitar packs share (docs/music-playback.md, settled 2).
import { model } from "@comp-markdown/guitar-player";

/** The instruments an author can choose. */
export type Sound = "piano" | "guitar";

/** Each sound's General MIDI program: the acoustic grand piano, the steel-string guitar. */
export const PROGRAMS: Readonly<Record<Sound, number>> = { piano: 0, guitar: 25 };

/**
 * Plays every track of `score` on `sound`, but its drums, which have no program: the track's instrument, and every
 * change of instrument in it, which would otherwise switch back.
 */
export function setSound(score: model.Score, sound: Sound): void {
  const program = PROGRAMS[sound];
  for (const track of score.tracks) {
    if (track.isPercussion) continue;
    track.playbackInfo.program = program;
    for (const staff of track.staves) {
      for (const bar of staff.bars) {
        for (const voice of bar.voices) {
          for (const beat of voice.beats) {
            for (const automation of beat.automations) {
              if (automation.type === model.AutomationType.Instrument) automation.value = program;
            }
          }
        }
      }
    }
  }
}
