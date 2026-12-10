// SoundCloud's links, its player and its sizes, and the component asking for the player only on the reader's click.
// The host's side (the click in the box, the origin, the player's frame) is in the browser tests, `test/page.test.ts`.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component from "./embed-soundcloud.ts";
import { playerOf, sizeOf, soundcloud, soundOf } from "./soundcloud.ts";

describe("soundOf", () => {
  it("reads a track's link and a playlist's, without SoundCloud's tracking parameters", () => {
    expect(soundOf("https://soundcloud.com/forss/flickermood")).toEqual({ kind: "track", page: "https://soundcloud.com/forss/flickermood" });
    expect(soundOf("https://m.soundcloud.com/forss/flickermood?si=abc&utm_source=clipboard")).toEqual({ kind: "track", page: "https://soundcloud.com/forss/flickermood" });
    expect(soundOf("https://soundcloud.com/forss/sets/soulhack/")).toEqual({ kind: "playlist", page: "https://soundcloud.com/forss/sets/soulhack" });
  });

  it("refuses an artist's own pages and any other address", () => {
    for (const url of [
      "https://soundcloud.com/forss",
      "https://soundcloud.com/forss/likes",
      "https://soundcloud.com/forss/sets",
      "https://soundcloud.com/forss/flickermood/comments",
      "http://soundcloud.com/forss/flickermood",
      "https://on.soundcloud.com/abc",
      "https://soundcloud.example/forss/flickermood",
      "not an address",
    ])
      expect(soundOf(url), url).toBeUndefined();
  });
});

describe("playerOf and sizeOf", () => {
  it("is the player with the page as its `url`, a row for a track and a list for a playlist", () => {
    expect(playerOf("https://soundcloud.com/forss/flickermood?si=abc")).toBe("https://w.soundcloud.com/player/?url=https%3A%2F%2Fsoundcloud.com%2Fforss%2Fflickermood");
    expect(playerOf("https://vimeo.com/76979871")).toBeUndefined();
    expect(sizeOf("https://soundcloud.com/forss/flickermood")).toEqual({ height: 166 });
    expect(sizeOf("https://soundcloud.com/forss/sets/soulhack")).toEqual({ height: 450 });
  });
});

describe("embed-soundcloud", () => {
  it("shows the label and SoundCloud's name, and asks for the player on the reader's click only, without autoplay", () => {
    const mounted = mountForTest(component, { params: { url: "https://soundcloud.com/forss/flickermood" }, fallback: "Flickermood, Forss" });
    expect(mounted.target.textContent).toBe("Flickermood, ForssSoundCloudPlay");
    expect(mounted.frames).toEqual([]);
    mounted.target.querySelector("button")?.click();
    expect(mounted.frames).toEqual([{ url: "https://w.soundcloud.com/player/?url=https%3A%2F%2Fsoundcloud.com%2Fforss%2Fflickermood", allow: ["encrypted-media"] }]);
    expect(soundcloud.allow).not.toContain("autoplay");
    mounted.destroy();
  });

  it("shows the fallback, with a warning, for an address that isn't a track's or a playlist's", () => {
    const mounted = mountForTest(component, { params: { url: "https://soundcloud.com/forss" }, fallback: "Forss" });
    expect(mounted.failures).toEqual(["SoundCloud doesn't play https://soundcloud.com/forss"]);
    expect(mounted.target.textContent).toBe("Forss");
    mounted.destroy();
  });
});
