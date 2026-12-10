import { describe, expect, it } from "vitest";
import { bytesOf, soundFont } from "./sound-font.ts";

describe("soundFont", () => {
  it("is Sonivox's bytes, a SoundFont: a RIFF file of the sfbk form", () => {
    const bytes = soundFont();
    const text = (from: number) => String.fromCharCode(...bytes.slice(from, from + 4));
    expect([text(0), text(8)]).toEqual(["RIFF", "sfbk"]);
  });

  it("is decoded once per frame", () => {
    expect(soundFont()).toBe(soundFont());
  });
});

describe("bytesOf", () => {
  it("decodes a base64 data: URL", () => {
    expect([...bytesOf("data:application/octet-stream;base64,AQID")]).toEqual([1, 2, 3]);
  });
});
