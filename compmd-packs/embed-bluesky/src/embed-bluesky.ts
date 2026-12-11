// `embed-bluesky`: the embed component for Bluesky's posts.
import { embed } from "@comp-markdown/embed";
import { bluesky } from "./bluesky.ts";

export default embed(bluesky);
