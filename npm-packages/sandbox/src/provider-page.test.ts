import { describe, expect, it } from "vitest";
import { confirmablePageOf, providerPageOf } from "./provider-page.ts";

const NETWORK = ["https://www.youtube-nocookie.com", "https://open.spotify.com/"];

describe("providerPageOf", () => {
  it("takes an address of one of the pack's origins, resolved", () => {
    expect(providerPageOf("https://www.youtube-nocookie.com/embed/abc?start=10", NETWORK, [])).toEqual({ url: "https://www.youtube-nocookie.com/embed/abc?start=10", allow: [] });
    expect(providerPageOf("https://open.spotify.com/embed/track/1", NETWORK, [])?.url).toBe("https://open.spotify.com/embed/track/1");
  });

  it("refuses an address of any other origin, one that only looks like it, and one that isn't a web page's (T15)", () => {
    for (const url of [
      "https://www.youtube.com/embed/abc",
      "https://www.youtube-nocookie.com.evil.example/embed/abc",
      "http://www.youtube-nocookie.com/embed/abc",
      "https://www.youtube-nocookie.com:8443/embed/abc",
      "javascript:alert(1)",
      "data:text/html,<p>hi</p>",
      "/embed/abc",
      "",
    ]) {
      expect(providerPageOf(url, NETWORK, []), url).toBeUndefined();
    }
  });

  it("takes an address of a subdomain the pack's network gives, or of any https: page for https: (spec §15)", () => {
    expect(providerPageOf("https://blog.example.com/post/", ["https://*.example.com"], [])?.url).toBe("https://blog.example.com/post/");
    expect(providerPageOf("https://example.com/post/", ["https://*.example.com"], [])).toBeUndefined();
    expect(providerPageOf("https://example.com.evil.example/post/", ["https://*.example.com"], [])).toBeUndefined();
    expect(providerPageOf("https://blog.example/post/", ["https:"], [])?.url).toBe("https://blog.example/post/");
    expect(providerPageOf("http://blog.example/post/", ["https:"], [])).toBeUndefined();
  });

  it("refuses every address for a pack given no origins", () => {
    expect(providerPageOf("https://www.youtube-nocookie.com/embed/abc", [], [])).toBeUndefined();
  });

  it("keeps only the features a player uses, each once, and never autoplay (T20)", () => {
    expect(providerPageOf("https://www.youtube-nocookie.com/embed/abc", NETWORK, ["autoplay", "fullscreen", "camera", "fullscreen", "encrypted-media", "geolocation"])?.allow).toEqual(["fullscreen", "encrypted-media"]);
  });
});

describe("confirmablePageOf", () => {
  it("takes any https address, resolved, with only the features a player uses", () => {
    expect(confirmablePageOf("https://player.example/embed/abc?t=10", ["autoplay", "fullscreen"])).toEqual({ url: "https://player.example/embed/abc?t=10", allow: ["fullscreen"] });
  });

  it("refuses an address that isn't https", () => {
    for (const url of ["http://player.example/embed/abc", "javascript:alert(1)", "data:text/html,<p>hi</p>", "/embed/abc", ""]) {
      expect(confirmablePageOf(url, []), url).toBeUndefined();
    }
  });
});
