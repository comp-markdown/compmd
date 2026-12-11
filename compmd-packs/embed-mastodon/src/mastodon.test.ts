// Mastodon's post links and embed pages on any server, the server the facade names, and the component asking for the
// post as it draws. The host's side (the servers it lists, the reader's confirmation, the post's frame) is in the
// browser tests, `test/page.test.ts`, and the sandbox's.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component from "./embed-mastodon.ts";
import { embedOf, mastodon, postOf, serverOf } from "./mastodon.ts";

const LINK = "https://mastodon.social/@Mastodon/117762358651459689";

describe("postOf", () => {
  it("reads a post's link on any server", () => {
    expect(postOf(LINK)).toEqual({ origin: "https://mastodon.social", user: "Mastodon", id: "117762358651459689" });
    expect(postOf("https://fosstodon.org/@someone_1/112233/?ref=x#top")).toEqual({ origin: "https://fosstodon.org", user: "someone_1", id: "112233" });
    expect(postOf("https://social.example:8443/@a/1")).toEqual({ origin: "https://social.example:8443", user: "a", id: "1" });
  });

  it("refuses any address that isn't shaped like a post", () => {
    for (const url of [
      "http://mastodon.social/@Mastodon/117762358651459689",
      "https://user:secret@mastodon.social/@Mastodon/117762358651459689",
      "https://mastodon.social/@Mastodon",
      "https://mastodon.social/@Mastodon/117762358651459689/embed",
      "https://mastodon.social/@someone@other.social/117762358651459689",
      "https://mastodon.social/users/Mastodon/statuses/117762358651459689",
      "https://mastodon.social/login",
      "https://mastodon.social/@Mastodon/not-a-number",
      "not an address",
    ])
      expect(postOf(url), url).toBeUndefined();
  });
});

describe("embedOf", () => {
  it("is the post's embed page on its own server, without the link's query or fragment", () => {
    expect(embedOf(LINK)).toBe(`${LINK}/embed`);
    expect(embedOf("https://fosstodon.org/@someone_1/112233/?ref=x#top")).toBe("https://fosstodon.org/@someone_1/112233/embed");
    expect(embedOf("https://mastodon.social/@Mastodon")).toBeUndefined();
  });
});

describe("serverOf", () => {
  it("names the server as the browser spells it, a look-alike international name as itself", () => {
    expect(serverOf(LINK)).toBe("mastodon.social");
    expect(serverOf("https://social.example:8443/@a/1")).toBe("social.example:8443");
    // "mastodon.social" with a Cyrillic "о".
    expect(serverOf("https://mastоdon.social/@Mastodon/1")).toBe("xn--mastdon-djg.social");
  });
});

describe("embed-mastodon", () => {
  it("shows the label and the post's server, at the post's height, and asks for the post as it draws, with no feature", () => {
    const mounted = mountForTest(component, { params: { url: LINK }, fallback: "Mastodon on portability" });
    expect(mounted.target.textContent).toBe("Mastodon on portabilitymastodon.socialShow the post");
    expect(mounted.target.querySelector<HTMLElement>(".embed-facade")?.style.height).toBe("600px");
    expect(mounted.frames).toEqual([{ url: `${LINK}/embed`, allow: [] }]);
    expect(mastodon.allow).toEqual([]);
    mounted.destroy();
  });

  it("shows the fallback, with a warning, for an address that isn't a post's", () => {
    const mounted = mountForTest(component, { params: { url: "https://mastodon.social/login" }, fallback: "Sign in" });
    expect(mounted.failures).toEqual(["This embed doesn't show https://mastodon.social/login"]);
    expect(mounted.target.textContent).toBe("Sign in");
    expect(mounted.frames).toEqual([]);
    mounted.destroy();
  });
});
