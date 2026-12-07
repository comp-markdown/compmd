// abcjs's note cache, which its synth reads before it fetches a note: by instrument, then by note name, a promise of
// the note's sound. Built from `abcjs/src`, the pack's module shares it with the synth.
declare module "abcjs/src/synth/sounds-cache.js" {
  const soundsCache: Record<string, Record<string, Promise<{ instrument: string; name: string; status: string; audioBuffer: AudioBuffer }>>>;
  export default soundsCache;
}
