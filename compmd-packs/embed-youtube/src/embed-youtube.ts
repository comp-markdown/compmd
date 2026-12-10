// `embed-youtube`: the embeds' facade (`@comp-markdown/embed`, bundled) with YouTube as its provider.
import { embed } from "@comp-markdown/embed";
import { youtube } from "./youtube.ts";

export default embed(youtube);
