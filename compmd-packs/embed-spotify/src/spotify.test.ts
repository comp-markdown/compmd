// Spotify's links, its player and its sizes, and the component asking for the player only on the reader's click. The
// host's side (the click in the box, the origin, the player's frame) is in the browser tests, `test/page.test.ts`.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component from "./embed-spotify.ts";
import { itemOf, playerOf, sizeOf, spotify } from "./spotify.ts";

const TRACK = "4cOdK2wGLETKBW3PvgPWqT";

describe("itemOf", () => {
  it("reads each kind of share link", () => {
    for (const kind of ["track", "album", "playlist", "episode", "show"]) expect(itemOf(`https://open.spotify.com/${kind}/${TRACK}`)).toEqual({ kind, id: TRACK });
  });

  it("reads a link with Spotify's `si` and a country in its path", () => {
    expect(itemOf(`https://open.spotify.com/intl-de/track/${TRACK}?si=abc123`)).toEqual({ kind: "track", id: TRACK });
    expect(itemOf(`https://open.spotify.com/intl-pt-br/album/${TRACK}`)).toEqual({ kind: "album", id: TRACK });
  });

  it("refuses any other address", () => {
    for (const url of [
      `http://open.spotify.com/track/${TRACK}`,
      `https://spotify.com/track/${TRACK}`,
      `https://open.spotify.com/artist/${TRACK}`,
      `https://open.spotify.com/track/${TRACK}/more`,
      "https://open.spotify.com/track/short",
      `https://open.spotify.com/embed/track/${TRACK}`,
      "not an address",
    ])
      expect(itemOf(url), url).toBeUndefined();
  });
});

describe("playerOf and sizeOf", () => {
  it("is the embed player, a row for a track or an episode, a list for the rest", () => {
    expect(playerOf(`https://open.spotify.com/track/${TRACK}?si=abc`)).toBe(`https://open.spotify.com/embed/track/${TRACK}`);
    expect(playerOf("https://example.com/")).toBeUndefined();
    expect(sizeOf(`https://open.spotify.com/track/${TRACK}`)).toEqual({ height: 152 });
    expect(sizeOf(`https://open.spotify.com/episode/${TRACK}`)).toEqual({ height: 152 });
    expect(sizeOf(`https://open.spotify.com/playlist/${TRACK}`)).toEqual({ height: 352 });
  });
});

describe("embed-spotify", () => {
  it("shows the label and Spotify's name, and asks for the player on the reader's click only, without autoplay", () => {
    const mounted = mountForTest(component, { params: { url: `https://open.spotify.com/track/${TRACK}` }, fallback: "A song" });
    expect(mounted.target.textContent).toBe("A songSpotifyPlay");
    expect(mounted.frames).toEqual([]);
    mounted.target.querySelector("button")?.click();
    expect(mounted.frames).toEqual([{ url: `https://open.spotify.com/embed/track/${TRACK}`, allow: spotify.allow }]);
    expect(spotify.allow).not.toContain("autoplay");
    mounted.destroy();
  });

  it("shows the fallback, with a warning, for an address that isn't a share link", () => {
    const mounted = mountForTest(component, { params: { url: `https://open.spotify.com/artist/${TRACK}` }, fallback: "The band" });
    expect(mounted.failures).toEqual([`Spotify doesn't play https://open.spotify.com/artist/${TRACK}`]);
    expect(mounted.target.textContent).toBe("The band");
    mounted.destroy();
  });
});
