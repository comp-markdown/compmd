// The embed component in happy-dom, through the host contract as the renderer runs it: the facade, the ask as it draws
// and on the button, and an address the provider doesn't play. The host's side of `frame` (the origin, the reader's
// confirmation, the player's frame) is the sandbox's, tested in its browser tests.
import { mountForTest } from "@compmd/pack/testing";
import { afterEach, describe, expect, it } from "vitest";
import { CLASSES, embed, type Provider } from "./embed.ts";

/** A provider whose share links are `https://share.example/<id>`, played at `https://player.example/embed/<id>`. */
const video: Provider = {
  name: "Example Video",
  action: "Play",
  player: (url) => {
    const id = /^https:\/\/share\.example\/(\w+)$/.exec(url)?.[1];
    return id === undefined ? undefined : `https://player.example/embed/${id}`;
  },
  allow: ["fullscreen", "encrypted-media"],
  size: { ratio: "16 / 9" },
};

const mounts: ReturnType<typeof mountForTest>[] = [];
afterEach(() => {
  for (const mounted of mounts.splice(0)) mounted.destroy();
});

/** The embed for `provider` with `url`, its fallback `label`. */
function shown(url: string, label = "Talk: CompMD in ten minutes", provider = video) {
  const mounted = mountForTest(embed(provider), { params: { url }, fallback: label });
  mounts.push(mounted);
  return mounted;
}

const button = (target: HTMLElement) => target.querySelector("button");

describe("embed", () => {
  it("shows the author's label, the provider's name and a button, at the player's size", () => {
    const { target } = shown("https://share.example/abc");
    expect(target.querySelector(`.${CLASSES.label}`)?.textContent).toBe("Talk: CompMD in ten minutes");
    expect(target.querySelector(`.${CLASSES.provider}`)?.textContent).toBe("Example Video");
    expect(button(target)?.textContent).toBe("Play");
    expect(button(target)?.getAttribute("aria-label")).toBe("Play: Talk: CompMD in ten minutes, Example Video");
    expect(target.querySelector<HTMLElement>(`.${CLASSES.facade}`)?.style.aspectRatio).toBe("16 / 9");
  });

  it("asks for the player as it draws, and again on the reader's click, with the provider's features", () => {
    const mounted = shown("https://share.example/abc");
    const player = { url: "https://player.example/embed/abc", allow: ["fullscreen", "encrypted-media"] };
    expect(mounted.frames).toEqual([player]);
    button(mounted.target)?.click();
    expect(mounted.frames).toEqual([player, player]);
  });

  it("takes a fixed height for a player of one", () => {
    const { target } = shown("https://share.example/abc", "A song", { ...video, size: { height: 152 } });
    expect(target.querySelector<HTMLElement>(`.${CLASSES.facade}`)?.style.height).toBe("152px");
  });

  it("takes the size of the player of its address, for a provider whose players differ", () => {
    const sized = { ...video, size: (url: string) => ({ height: url.endsWith("album") ? 352 : 152 }) };
    const facadeOf = (url: string) => shown(url, "Music", sized).target.querySelector<HTMLElement>(`.${CLASSES.facade}`);
    expect(facadeOf("https://share.example/album")?.style.height).toBe("352px");
    expect(facadeOf("https://share.example/track")?.style.height).toBe("152px");
  });

  it("names the site of the address, for a provider of many sites' pages", () => {
    const pages: Provider = { ...video, name: (url) => new URL(url).hostname, player: (url) => (url.startsWith("https://") ? url : undefined) };
    const { target } = shown("https://news.example/today", "Today's news", pages);
    expect(target.querySelector(`.${CLASSES.provider}`)?.textContent).toBe("news.example");
    expect(button(target)?.getAttribute("aria-label")).toBe("Play: Today's news, news.example");
    expect(shown("http://news.example/today", "Today's news", pages).failures).toEqual(["This embed doesn't show http://news.example/today"]);
  });

  it("shows the address when the author wrote no label", () => {
    const { target } = shown("https://share.example/abc", " ");
    expect(target.querySelector(`.${CLASSES.label}`)?.textContent).toBe("https://share.example/abc");
  });

  it("shows the fallback, with a warning, for an address the provider doesn't play, until it changes", () => {
    const mounted = shown("https://elsewhere.example/abc", "The talk");
    expect(mounted.failures).toEqual(["Example Video doesn't play https://elsewhere.example/abc"]);
    expect(mounted.target.textContent).toBe("The talk");
    expect(button(mounted.target)).toBeNull();
    expect(mounted.frames).toEqual([]);
    mounted.update({ url: "https://share.example/def" });
    expect(mounted.frames).toEqual([{ url: "https://player.example/embed/def", allow: ["fullscreen", "encrypted-media"] }]);
  });

  it("warns with the provider's own reason, for an address the author can mend", () => {
    const mending: Provider = { ...video, refusal: (url) => (url.startsWith("https://share.example/") ? "Example Video needs the video's number" : undefined) };
    expect(shown("https://share.example/a-b", "The talk", mending).failures).toEqual(["Example Video needs the video's number"]);
    expect(shown("https://elsewhere.example/abc", "The talk", mending).failures).toEqual(["Example Video doesn't play https://elsewhere.example/abc"]);
  });

  it("asks for the address it shows now, after an update", () => {
    const mounted = shown("https://share.example/abc");
    mounted.update({ url: "https://share.example/xyz" });
    button(mounted.target)?.click();
    expect(mounted.frames.map((frame) => frame.url)).toEqual([
      "https://player.example/embed/abc",
      "https://player.example/embed/xyz",
      "https://player.example/embed/xyz",
    ]);
  });
});
