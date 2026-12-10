// `embed-spotify`: the embeds' facade (`@comp-markdown/embed`, bundled) with Spotify as its provider.
import { embed } from "@comp-markdown/embed";
import { spotify } from "./spotify.ts";

export default embed(spotify);
