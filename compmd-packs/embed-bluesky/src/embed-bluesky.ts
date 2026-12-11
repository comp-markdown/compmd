// `embed-bluesky`: the embeds' facade (`@comp-markdown/embed`, bundled) with Bluesky as its provider.
import { embed } from "@comp-markdown/embed";
import { bluesky } from "./bluesky.ts";

export default embed(bluesky);
