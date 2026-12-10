// `embed-vimeo`: the embeds' facade (`@comp-markdown/embed`, bundled) with Vimeo as its provider.
import { embed } from "@comp-markdown/embed";
import { vimeo } from "./vimeo.ts";

export default embed(vimeo);
