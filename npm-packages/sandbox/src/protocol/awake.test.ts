import { afterEach, describe, expect, it, vi } from "vitest";
import { afterAwake, AWAKE_TICK_MS } from "./awake.ts";

afterEach(() => {
  vi.useRealTimers();
});

describe("afterAwake", () => {
  it("is done once the thread has been awake that long, and not a tick before", () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const done = vi.fn();
    afterAwake(1000, done);
    vi.advanceTimersByTime(1000 - AWAKE_TICK_MS);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(AWAKE_TICK_MS);
    expect(done).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("is never done once cancelled", () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const done = vi.fn();
    afterAwake(1000, done)();
    vi.advanceTimersByTime(5000);
    expect(done).not.toHaveBeenCalled();
  });
});
