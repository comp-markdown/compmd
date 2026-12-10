// `embed-codepen`: the embeds' facade (`@comp-markdown/embed`, bundled) with CodePen as its provider.
import { embed } from "@comp-markdown/embed";
import { codepen } from "./codepen.ts";

export default embed(codepen);
