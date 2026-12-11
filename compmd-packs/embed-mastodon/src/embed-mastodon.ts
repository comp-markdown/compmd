// `embed-mastodon`: the embeds' facade (`@comp-markdown/embed`, bundled) with a Mastodon server as its provider.
import { embed } from "@comp-markdown/embed";
import { mastodon } from "./mastodon.ts";

export default embed(mastodon);
