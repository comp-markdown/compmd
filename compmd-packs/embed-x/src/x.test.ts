// X's post links and embed pages, and the component asking for the post as it draws. The host's side (the origin, the
// post's frame) is in the browser tests, `test/page.test.ts`.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component from "./embed-x.ts";
import { embedOf, postOf, x } from "./x.ts";

describe("postOf", () => {
  it("reads a post's link, on x.com or twitter.com", () => {
    expect(postOf("https://x.com/jack/status/20")).toBe("20");
    expect(postOf("https://twitter.com/jack/status/20/")).toBe("20");
    expect(postOf("https://mobile.twitter.com/jack/statuses/20")).toBe("20");
    expect(postOf("https://www.x.com/jack/status/1234567890123456789?s=20")).toBe("1234567890123456789");
  });

  it("refuses any other address", () => {
    for (const url of [
      "http://x.com/jack/status/20",
      "https://user:secret@x.com/jack/status/20",
      "https://x.com/jack",
      "https://x.com/jack/status/20/photo/1",
      "https://x.com/jack/status/not-a-number",
      "https://x.example/jack/status/20",
      "https://platform.twitter.com/embed/Tweet.html?id=20",
      "not an address",
    ])
      expect(postOf(url), url).toBeUndefined();
  });
});

describe("embedOf", () => {
  it("is the post's embed page, asked not to track the reader", () => {
    expect(embedOf("https://x.com/jack/status/20")).toBe("https://platform.twitter.com/embed/Tweet.html?id=20&dnt=true");
    expect(embedOf("https://x.com/jack")).toBeUndefined();
  });
});

describe("embed-x", () => {
  it("shows the label and X's name, at the post's height, and asks for the post as it draws, with no feature", () => {
    const mounted = mountForTest(component, { params: { url: "https://x.com/jack/status/20" }, fallback: "The first post" });
    expect(mounted.target.textContent).toBe("The first postXShow the post");
    expect(mounted.target.querySelector<HTMLElement>(".embed-facade")?.style.height).toBe("600px");
    expect(mounted.frames).toEqual([{ url: "https://platform.twitter.com/embed/Tweet.html?id=20&dnt=true", allow: [] }]);
    expect(x.allow).toEqual([]);
    mounted.destroy();
  });

  it("shows the fallback, with a warning, for an address that isn't a post's", () => {
    const mounted = mountForTest(component, { params: { url: "https://x.com/jack" }, fallback: "jack" });
    expect(mounted.failures).toEqual(["X doesn't play https://x.com/jack"]);
    expect(mounted.target.textContent).toBe("jack");
    mounted.destroy();
  });
});
