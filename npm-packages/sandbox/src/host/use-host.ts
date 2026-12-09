// A trusted component's `host` for each use (CMD-497): when the host gives a function, each use gets the API that
// function gives its caller, as each permissive frame does, so the host knows which use calls it.

import { nodesMountOf, rendersSlots, type Mount } from "@compmd/render";
import type { HostClient } from "../host-api.ts";

/** A use's own `host`, and what lets it go when the use goes. */
export interface UseHost {
  client: HostClient;
  release(): void;
}

/** What a mount gives back, of either kind: one that takes its params, or one that renders its slots. */
interface Handle {
  update?: (...args: never[]) => void;
  destroy?: () => void;
}

/** `mounted`, its `destroy` letting the use's `host` go first. */
function releasing<T extends Handle>(mounted: T | undefined, release: () => void): T {
  return {
    ...(mounted?.update ? { update: mounted.update.bind(mounted) } : {}),
    destroy: () => {
      release();
      mounted?.destroy?.();
    },
  } as T;
}

/** Runs `run` with the use's own `host`, which goes when `run` throws or the use is destroyed. */
// A mount that returns nothing, as a plain component may, is run here too.
// eslint-disable-next-line @typescript-eslint/no-invalid-void-type
function hosted<T extends Handle>(host: UseHost, run: (client: HostClient) => T | undefined | void): T {
  let mounted: T | undefined;
  try {
    mounted = run(host.client) ?? undefined;
  } catch (error) {
    host.release();
    throw error;
  }
  return releasing(mounted, () => {
    host.release();
  });
}

/**
 * `mount` with a `host` of its own for each use, which `hostFor` makes from the use's box. A mount that renders its
 * slots (`rendersSlots`) stays one.
 *
 * @example
 * const stars = withUseHost(react(Stars), (box) => localHostFor({ component: "stars", level: "trusted", element: box }));
 */
export function withUseHost(mount: Mount, hostFor: (box: Element) => UseHost): Mount {
  const nodes = nodesMountOf(mount);
  if (nodes) return rendersSlots((target, context) => hosted(hostFor(target), (host) => nodes(target, { ...context, host })));
  // The use's own context, which the renderer keeps up to date (`scheme`, `expanded`, …): a copy would keep it as it was.
  return (target, context) => hosted(hostFor(target), (host) => mount(target, Object.assign(context, { host })));
}
