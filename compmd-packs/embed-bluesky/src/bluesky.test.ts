// Bluesky's post links and embed pages, and the component asking for the post as it draws. The host's side (the origin,
// the post's frame) is in the browser tests, `test/page.test.ts`.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import { bluesky, embedOf, postOf, refusalOf } from "./bluesky.ts";
import component from "./embed-bluesky.ts";

const DID = "did:plc:z72i7hdynmk6r22z27h6tvur";
const LINK = `https://bsky.app/profile/${DID}/post/3n4dlnvtgi22g`;

describe("postOf", () => {
  it("reads a post's link that names its author's DID, a PLC one or a web one", () => {
    expect(postOf(LINK)).toEqual({ did: DID, rkey: "3n4dlnvtgi22g" });
    expect(postOf(`${LINK}/`)).toEqual({ did: DID, rkey: "3n4dlnvtgi22g" });
    expect(postOf("https://bsky.app/profile/did:web:example.com/post/3n4dlnvtgi22g")).toEqual({ did: "did:web:example.com", rkey: "3n4dlnvtgi22g" });
    expect(postOf(`https://bsky.app/profile/${encodeURIComponent(DID)}/post/3n4dlnvtgi22g`)).toEqual({ did: DID, rkey: "3n4dlnvtgi22g" });
  });

  it("refuses a link that names a handle, and any other address", () => {
    for (const url of [
      "https://bsky.app/profile/bsky.app/post/3n4dlnvtgi22g",
      `http://bsky.app/profile/${DID}/post/3n4dlnvtgi22g`,
      `https://user:secret@bsky.app/profile/${DID}/post/3n4dlnvtgi22g`,
      `https://bsky.example/profile/${DID}/post/3n4dlnvtgi22g`,
      `https://bsky.app/profile/${DID}`,
      `https://bsky.app/profile/${DID}/post/..`,
      "https://bsky.app/profile/did:plc:short/post/3n4dlnvtgi22g",
      `https://embed.bsky.app/embed/${DID}/app.bsky.feed.post/3n4dlnvtgi22g`,
      "not an address",
    ])
      expect(postOf(url), url).toBeUndefined();
  });
});

describe("embedOf", () => {
  it("is the post's embed page on embed.bsky.app", () => {
    expect(embedOf(LINK)).toBe(`https://embed.bsky.app/embed/${DID}/app.bsky.feed.post/3n4dlnvtgi22g`);
    expect(embedOf("https://bsky.app/profile/bsky.app/post/3n4dlnvtgi22g")).toBeUndefined();
  });
});

describe("refusalOf", () => {
  it("says where the DID is, for a link that names a handle, and nothing for any other address", () => {
    expect(refusalOf("https://bsky.app/profile/bsky.app/post/3n4dlnvtgi22g")).toMatch(/^Bluesky's embed needs the post's link with its author's DID, not the handle bsky\.app: .*Embed post/);
    expect(refusalOf(LINK)).toBeUndefined();
    expect(refusalOf("https://youtu.be/M7lc1UVf-VE")).toBeUndefined();
  });
});

describe("embed-bluesky", () => {
  it("shows the label and Bluesky's name, at the post's height, and asks for the post as it draws, with no feature", () => {
    const mounted = mountForTest(component, { params: { url: LINK }, fallback: "Bluesky's post on its new version" });
    expect(mounted.target.textContent).toBe("Bluesky's post on its new versionBlueskyShow the post");
    expect(mounted.target.querySelector<HTMLElement>(".embed-facade")?.style.height).toBe("600px");
    expect(mounted.frames).toEqual([{ url: `https://embed.bsky.app/embed/${DID}/app.bsky.feed.post/3n4dlnvtgi22g`, allow: [] }]);
    expect(bluesky.allow).toEqual([]);
    mounted.destroy();
  });

  it("shows the fallback, warning where the DID is, for a link that names a handle", () => {
    const mounted = mountForTest(component, { params: { url: "https://bsky.app/profile/bsky.app/post/3n4dlnvtgi22g" }, fallback: "The post" });
    expect(mounted.failures).toEqual([refusalOf("https://bsky.app/profile/bsky.app/post/3n4dlnvtgi22g")]);
    expect(mounted.target.textContent).toBe("The post");
    expect(mounted.frames).toEqual([]);
    mounted.destroy();
  });

  it("shows the fallback, with a warning, for an address that isn't a post's", () => {
    const mounted = mountForTest(component, { params: { url: "https://bsky.app/profile/bsky.app" }, fallback: "Bluesky" });
    expect(mounted.failures).toEqual(["Bluesky doesn't play https://bsky.app/profile/bsky.app"]);
    mounted.destroy();
  });
});
