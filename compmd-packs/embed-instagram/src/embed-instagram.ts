// `embed-instagram`: the embeds' facade (`@comp-markdown/embed`, bundled) with Instagram as its provider.
import { embed } from "@comp-markdown/embed";
import { instagram } from "./instagram.ts";

export default embed(instagram);
