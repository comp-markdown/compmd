// CodePen, as an embed's provider (docs/first-components.md, Embeds): a pen's links, its embed on codepen.io showing the
// result, at CodePen's default height, and the features it uses, `autoplay` never among them (docs/embeds.md,
// decision 4).
import type { Provider } from "@comp-markdown/embed";

/** The origin CodePen's embeds are on, which a host gives the pack (its `network`). */
export const PLAYER_ORIGIN = "https://codepen.io";

/** A pen: its author and its id. */
export interface Pen {
  user: string;
  id: string;
}

/** A pen's path, as its editor, its full page or its details show it. */
const PATH = /^\/([\w-]+)\/(?:pen|full|details)\/([A-Za-z0-9]+)\/?$/;

/**
 * The pen `url` names: `https://codepen.io/USER/pen/ID`, or its full page's or its details' address. `undefined` for
 * any other address.
 *
 * @example
 * penOf("https://codepen.io/Mamboleoo/pen/XWJPxpZ"); // { user: "Mamboleoo", id: "XWJPxpZ" }
 */
export function penOf(url: string): Pen | undefined {
  const address = URL.parse(url);
  if (address?.origin !== PLAYER_ORIGIN) return undefined;
  const [, user, id] = PATH.exec(address.pathname) ?? [];
  return user === undefined || id === undefined ? undefined : { user, id };
}

/** The embed's address for `url`, showing the pen's result, or `undefined` for an address that isn't a pen's. */
export function playerOf(url: string): string | undefined {
  const pen = penOf(url);
  return pen && `${PLAYER_ORIGIN}/${pen.user}/embed/${pen.id}?default-tab=result`;
}

export const codepen: Provider = {
  name: "CodePen",
  action: "Run",
  player: playerOf,
  allow: ["fullscreen"],
  size: { height: 300 },
};
