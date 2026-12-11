// The embeds' shared part (docs/embeds.md, decision 10), which each provider's pack bundles: its component, made from
// the provider. It draws the facade and asks the host for the player as it draws (`frame`, spec §7.4), which the host
// opens over it at once for a permissive use given the player's origin (decision 2); the facade's button asks again,
// for a host that shows its notice on the reader's click.
import { component, type Mount } from "@compmd/pack/component";
import { facade } from "./facade.ts";
import type { Provider } from "./provider.ts";

export { CLASSES, facade } from "./facade.ts";
export type { PlayerSize, Provider } from "./provider.ts";

/** An embed's params: the address the author wrote, a declared `url` param (decision 9). */
export interface EmbedParams {
  url: string;
}

/**
 * The embed component for `provider`: a provider's pack's default export. An address the provider doesn't play shows
 * the use's fallback, the author's link, with a warning, until the address changes.
 *
 * @example
 * export default embed(youtube);
 */
export function embed(provider: Provider): Mount {
  return component<EmbedParams>((target, context) => {
    const draw = ({ url }: EmbedParams) => {
      const player = provider.player(url);
      if (player === undefined) {
        context.fail(provider.refusal?.(url) ?? (typeof provider.name === "function" ? `This embed doesn't show ${url}` : `${provider.name} doesn't play ${url}`));
        return;
      }
      const label = context.fallback.text.trim() || url;
      const name = typeof provider.name === "function" ? provider.name(url) : provider.name;
      const size = typeof provider.size === "function" ? provider.size(url) : provider.size;
      const ask = () => {
        context.frame(player, provider.allow);
      };
      target.replaceChildren(facade(target.ownerDocument, { name, action: provider.action }, size, label, ask));
      ask();
    };
    draw(context.params);
    return { update: draw };
  });
}
