// The synth on the frame's thread, with Web Audio stood in for (happy-dom has none): made without a worker, the
// SoundFont from the module loaded, and a SoundFont alphaTab can't read refused. The packs' page tests play it in Chrome
// and WebKit.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** An audio context as a frame has one before the reader's click: suspended, at 44.1 kHz. */
class SuspendedContext {
  state = "suspended";
  sampleRate = 44_100;
  resume = vi.fn(() => Promise.resolve());
  close = vi.fn(() => Promise.resolve());
}

beforeEach(() => {
  vi.stubGlobal("AudioContext", SuspendedContext);
  vi.stubGlobal("Worker", undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  vi.doUnmock("./sound-font.ts");
});

describe("frameSynth", () => {
  it("makes alphaSynth on the frame's thread with Sonivox loaded, its audio waiting for the reader's click", async () => {
    const { frameSynth } = await import("./frame-synth.ts");
    const player = await frameSynth();
    expect(player.isReady).toBe(true);
    // Ready for a MIDI file, not for playback, which needs one.
    expect(player.isReadyForPlayback).toBe(false);
    expect((player.output as unknown as { context: SuspendedContext }).context.state).toBe("suspended");
    player.destroy();
  });

  it("refuses a SoundFont alphaTab can't read", async () => {
    vi.doMock("./sound-font.ts", () => ({ soundFont: () => new Uint8Array([1, 2, 3]) }));
    const { frameSynth } = await import("./frame-synth.ts");
    await expect(frameSynth()).rejects.toBeInstanceOf(Error);
  });
});
