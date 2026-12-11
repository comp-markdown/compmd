// `embed-page`: the embeds' facade (`@comp-markdown/embed`, bundled) with a web page as its provider.
import { embed } from "@comp-markdown/embed";
import { page } from "./page.ts";

export default embed(page);
