// Vimeo's links and player, and the component asking for the player only on the reader's click. The host's side (the
// click in the box, the origin, the player's frame) is in the browser tests, `test/page.test.ts`.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component from "./embed-vimeo.ts";
import { playerOf, videoOf, vimeo } from "./vimeo.ts";

describe("videoOf", () => {
  it("reads a video's link, and an unlisted video's key", () => {
    expect(videoOf("https://vimeo.com/76979871")).toEqual({ id: "76979871" });
    expect(videoOf("https://www.vimeo.com/76979871/")).toEqual({ id: "76979871" });
    expect(videoOf("https://vimeo.com/76979871/8272103f6e")).toEqual({ id: "76979871", key: "8272103f6e" });
  });

  it("refuses any other address", () => {
    for (const url of [
      "http://vimeo.com/76979871",
      "https://vimeo.com/channels/staffpicks",
      "https://vimeo.com/76979871/not-a-key",
      "https://player.vimeo.com/video/76979871",
      "https://vimeo.example/76979871",
      "not an address",
    ])
      expect(videoOf(url), url).toBeUndefined();
  });
});

describe("playerOf", () => {
  it("is the player, asked not to track the reader, with an unlisted video's key", () => {
    expect(playerOf("https://vimeo.com/76979871")).toBe("https://player.vimeo.com/video/76979871?dnt=1");
    expect(playerOf("https://vimeo.com/76979871/8272103f6e")).toBe("https://player.vimeo.com/video/76979871?h=8272103f6e&dnt=1");
    expect(playerOf("https://youtu.be/M7lc1UVf-VE")).toBeUndefined();
  });
});

describe("embed-vimeo", () => {
  it("shows the label and Vimeo's name, and asks for the player on the reader's click only, without autoplay", () => {
    const mounted = mountForTest(component, { params: { url: "https://vimeo.com/76979871" }, fallback: "The film" });
    expect(mounted.target.textContent).toBe("The filmVimeoPlay");
    expect(mounted.frames).toEqual([]);
    mounted.target.querySelector("button")?.click();
    expect(mounted.frames).toEqual([{ url: "https://player.vimeo.com/video/76979871?dnt=1", allow: vimeo.allow }]);
    expect(vimeo.allow).not.toContain("autoplay");
    mounted.destroy();
  });

  it("shows the fallback, with a warning, for an address that isn't a video's", () => {
    const mounted = mountForTest(component, { params: { url: "https://vimeo.com/channels/staffpicks" }, fallback: "Staff picks" });
    expect(mounted.failures).toEqual(["Vimeo doesn't play https://vimeo.com/channels/staffpicks"]);
    expect(mounted.target.textContent).toBe("Staff picks");
    mounted.destroy();
  });
});
