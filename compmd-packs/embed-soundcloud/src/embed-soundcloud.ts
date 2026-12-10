// `embed-soundcloud`: the embeds' facade (`@comp-markdown/embed`, bundled) with SoundCloud as its provider.
import { embed } from "@comp-markdown/embed";
import { soundcloud } from "./soundcloud.ts";

export default embed(soundcloud);
