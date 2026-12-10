// YouTube's links and player, and the component asking for the player only on the reader's click. The host's side
// (the click in the box, the origin, the player's frame) is in the browser tests, `test/page.test.ts`.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component from "./embed-youtube.ts";
import { playerOf, videoOf, youtube } from "./youtube.ts";

describe("videoOf", () => {
  it("reads a share link, and its start", () => {
    expect(videoOf("https://youtu.be/M7lc1UVf-VE")).toEqual({ id: "M7lc1UVf-VE" });
    expect(videoOf("https://youtu.be/M7lc1UVf-VE?si=abc123")).toEqual({ id: "M7lc1UVf-VE" });
    expect(videoOf("https://youtu.be/M7lc1UVf-VE?t=42")).toEqual({ id: "M7lc1UVf-VE", start: 42 });
  });

  it("reads a watch page's address, and its start", () => {
    expect(videoOf("https://www.youtube.com/watch?v=M7lc1UVf-VE")).toEqual({ id: "M7lc1UVf-VE" });
    expect(videoOf("https://m.youtube.com/watch?v=M7lc1UVf-VE&t=90s")).toEqual({ id: "M7lc1UVf-VE", start: 90 });
  });

  it("refuses any other address", () => {
    for (const url of [
      "http://youtu.be/M7lc1UVf-VE",
      "https://youtu.be/",
      "https://youtu.be/M7lc1UVf-VE/more",
      "https://www.youtube.com/watch",
      "https://www.youtube.com/channel/M7lc1UVf-VE",
      "https://youtube.example/watch?v=M7lc1UVf-VE",
      "https://www.youtube.com/watch?v=short",
      "not an address",
    ])
      expect(videoOf(url), url).toBeUndefined();
  });

  it("ignores a start it can't read", () => {
    expect(videoOf("https://youtu.be/M7lc1UVf-VE?t=1m30s")).toEqual({ id: "M7lc1UVf-VE" });
  });
});

describe("playerOf", () => {
  it("is the player on youtube-nocookie.com, with no autoplay parameter", () => {
    expect(playerOf("https://youtu.be/M7lc1UVf-VE")).toBe("https://www.youtube-nocookie.com/embed/M7lc1UVf-VE");
    expect(playerOf("https://youtu.be/M7lc1UVf-VE?t=42")).toBe("https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?start=42");
    expect(playerOf("https://vimeo.com/76979871")).toBeUndefined();
  });
});

describe("embed-youtube", () => {
  it("shows the label and YouTube's name, and asks for the player on the reader's click only, without autoplay", () => {
    const mounted = mountForTest(component, { params: { url: "https://youtu.be/M7lc1UVf-VE" }, fallback: "The talk" });
    expect(mounted.target.textContent).toBe("The talkYouTubePlay");
    expect(mounted.frames).toEqual([]);
    mounted.target.querySelector("button")?.click();
    expect(mounted.frames).toEqual([{ url: "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE", allow: youtube.allow }]);
    expect(youtube.allow).not.toContain("autoplay");
    mounted.destroy();
  });

  it("shows the fallback, with a warning, for an address that isn't a video's", () => {
    const mounted = mountForTest(component, { params: { url: "https://www.youtube.com/@compmd" }, fallback: "The channel" });
    expect(mounted.failures).toEqual(["YouTube doesn't play https://www.youtube.com/@compmd"]);
    expect(mounted.target.textContent).toBe("The channel");
    mounted.destroy();
  });
});
