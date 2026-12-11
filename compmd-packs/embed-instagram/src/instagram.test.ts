// Instagram's post links and embed pages, and the component asking for the post as it draws. The host's side (the
// origin, the post's frame) is in the browser tests, `test/page.test.ts`.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component from "./embed-instagram.ts";
import { embedOf, instagram, postOf } from "./instagram.ts";

describe("postOf", () => {
  it("reads a post's link and a reel's, with its author's name before it or not", () => {
    expect(postOf("https://www.instagram.com/p/BsOGulcndj-/")).toBe("BsOGulcndj-");
    expect(postOf("https://instagram.com/p/BsOGulcndj-")).toBe("BsOGulcndj-");
    expect(postOf("https://www.instagram.com/reel/C1a2b3c4d5e/?igsh=abc")).toBe("C1a2b3c4d5e");
    expect(postOf("https://www.instagram.com/world_record_egg/p/BsOGulcndj-/")).toBe("BsOGulcndj-");
  });

  it("refuses any other address", () => {
    for (const url of [
      "http://www.instagram.com/p/BsOGulcndj-/",
      "https://user:secret@www.instagram.com/p/BsOGulcndj-/",
      "https://www.instagram.com/world_record_egg/",
      "https://www.instagram.com/p/BsOGulcndj-/embed/",
      "https://www.instagram.com/stories/world_record_egg/1234567890/",
      "https://instagram.example/p/BsOGulcndj-/",
      "not an address",
    ])
      expect(postOf(url), url).toBeUndefined();
  });
});

describe("embedOf", () => {
  it("is the post's embed page, a reel's too", () => {
    expect(embedOf("https://www.instagram.com/p/BsOGulcndj-/")).toBe("https://www.instagram.com/p/BsOGulcndj-/embed/");
    expect(embedOf("https://www.instagram.com/reel/C1a2b3c4d5e/")).toBe("https://www.instagram.com/p/C1a2b3c4d5e/embed/");
    expect(embedOf("https://www.instagram.com/world_record_egg/")).toBeUndefined();
  });
});

describe("embed-instagram", () => {
  it("shows the label and Instagram's name, at the post's height, and asks for the post as it draws, with no feature", () => {
    const mounted = mountForTest(component, { params: { url: "https://www.instagram.com/p/BsOGulcndj-/" }, fallback: "The egg" });
    expect(mounted.target.textContent).toBe("The eggInstagramShow the post");
    expect(mounted.target.querySelector<HTMLElement>(".embed-facade")?.style.height).toBe("720px");
    expect(mounted.frames).toEqual([{ url: "https://www.instagram.com/p/BsOGulcndj-/embed/", allow: [] }]);
    expect(instagram.allow).toEqual([]);
    mounted.destroy();
  });

  it("shows the fallback, with a warning, for an address that isn't a post's", () => {
    const mounted = mountForTest(component, { params: { url: "https://www.instagram.com/world_record_egg/" }, fallback: "The egg's account" });
    expect(mounted.failures).toEqual(["Instagram doesn't play https://www.instagram.com/world_record_egg/"]);
    expect(mounted.target.textContent).toBe("The egg's account");
    mounted.destroy();
  });
});
