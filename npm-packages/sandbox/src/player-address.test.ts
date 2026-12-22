import { describe, expect, it } from "vitest";
import { playerAddress } from "./player-address.ts";

const ON_A_SCHEME = "compmd://localhost/frames/1df336e75685de8c/permissive.html";
const YOUTUBE = "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE";
const SPOTIFY = "https://open.spotify.com/embed/track/abc";

describe("the player page's address", () => {
  it("is next to the frame document, for a host on the web", () => {
    for (const base of ["https://app.example/compmd/frames/1df3/", "http://compmd.localhost/frames/1df3/"]) {
      expect(playerAddress(`${base}strict.html`, YOUTUBE)).toBe(`${base}player.html`);
    }
  });

  it("is on the adapter's http origin when it gives one, for every provider", () => {
    for (const url of [YOUTUBE, SPOTIFY]) {
      expect(playerAddress(ON_A_SCHEME, url, "http://127.0.0.1:4270")).toBe("http://127.0.0.1:4270/frames/1df336e75685de8c/player.html");
    }
  });

  it("is none on a scheme for a site that needs a referrer, and only for it", () => {
    for (const url of [YOUTUBE, "https://youtube.com/embed/a", "https://www.youtube.com/embed/a"]) {
      expect(playerAddress(ON_A_SCHEME, url), url).toBeUndefined();
    }
    for (const url of [SPOTIFY, "https://notyoutube.com/embed/a", "https://youtube.com.example/embed/a"]) {
      expect(playerAddress(ON_A_SCHEME, url), url).toBe("compmd://localhost/frames/1df336e75685de8c/player.html");
    }
  });
});
