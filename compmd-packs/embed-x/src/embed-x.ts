// `embed-x`: the embeds' facade (`@comp-markdown/embed`, bundled) with X as its provider.
import { embed } from "@comp-markdown/embed";
import { x } from "./x.ts";

export default embed(x);
