// The renderer's components where a part renders: a component of this level runs here, one of a lower level gets a
// frame of its own where it is used, and one of a higher level shows its fallback, since the frames only go down in
// trust (docs/running-components-in-the-sandbox.md, decisions 1 and 4, Q2).

import { rendersSlots, type ExpandedInput, type ExpandedUse, type Mount, type MountedNodes } from "@compmd/render";
import { basicOf } from "./basics/index.ts";
import { MountSet } from "./mount-set.ts";
import type { Observer } from "./observer.ts";
import { hasCode, type ComponentCode, type ErrorReason, type Level, type Scheme } from "./protocol/messages.ts";
import { timed } from "./timed.ts";

/** Where a part renders: in a frame of a level, or in the host's page, where trusted code runs. */
export type Here = Level | "host";

const RANK: Record<ComponentCode["level"] | Here, number> = { strict: 0, permissive: 1, trusted: 2, host: 2 };

/** A use in its frame, as the renderer updates it, with the document's code when it changes. */
export interface FramedUse extends MountedNodes {
  code(components: readonly ComponentCode[]): void;
  /** The use's box shows over the window, or is back in its place: the frame's component that asked is told. */
  expanded(on: boolean): void;
  /** The page's theme tokens (spec §9.4), which a frame's document doesn't inherit. */
  theme(tokens: Readonly<Record<string, string>>): void;
  /** The host's stylesheets, in place of those the frame had. */
  styles(urls: readonly string[]): void;
  /** The page's colour scheme, which a frame's document doesn't inherit either. */
  scheme(scheme: Scheme): void;
  /** Reads the use's box's type again, which the host's theme may have changed, and sends it when it did. */
  restyle(): void;
  /**
   * Calls `listener` if the frame stops answering or is of another protocol version (`threw`), or never loaded its
   * runtime (`failed`).
   */
  failed(listener: (message: string, reason: "threw" | "failed") => void): void;
  /** Resolves once the frame has settled after everything sent it, its size applied; or it is gone. */
  settled(): Promise<void>;
}

export interface MountsOptions {
  here: Here;
  /** The mounts of components of this level: their loaded code, or the host's trusted components. */
  inline: MountSet;
  /**
   * Frames a use of a lower level in `target`, which shows `fallback` until the frame's component has mounted. The
   * frame's component asks for the box over the window, or back, by `expand`, the use's own (spec §7.4).
   */
  frame(target: Element, node: ExpandedUse, inputs: Readonly<Record<string, ExpandedInput>>, component: ComponentCode, fallback: Element, expand: (on: boolean) => void): FramedUse;
  /**
   * A component shows its fallback: it can't run here (`not-here`), its frame stopped answering (`threw`), or its frame
   * never loaded its runtime (`failed`).
   */
  report(component: string, reason: ErrorReason, message: string): void;
  /**
   * The window's observer, which records each component mounted here, with how long it took to mount and update: only
   * where `inline` holds the components' own mounts, as the host's page's trusted ones. A frame's components wait for
   * their code, so `Components` times them as that code mounts.
   */
  observer?: Observer;
}

/** Whether a frame of `level`, a permissive one made for `pack`, runs `component` or frames it below it. */
const runsIn = (component: ComponentCode, level: Level, pack: string | undefined): boolean =>
  RANK[component.level] < RANK[level] || (component.level === level && (level === "strict" || component.pack === pack));

/**
 * What a frame of `level` gets of `components`: the code of those it runs or frames below it, and only the name and
 * level of the rest, so it never holds code it can't run. A permissive frame is `pack`'s, and runs that pack's
 * permissive code only: the network and `host` one pack is given reach no other code (spec §15).
 */
export function codeFor(components: readonly ComponentCode[], level: Level, pack?: string): ComponentCode[] {
  return components.map((component) => (runsIn(component, level, pack) ? component : withoutCode(component)));
}

/** What `component` is, without its code: for a frame that doesn't run it. */
export const withoutCode = ({ name, level, pack, print, example }: ComponentCode): ComponentCode => ({
  name,
  level,
  ...(pack === undefined ? {} : { pack }),
  ...(print ? { print } : {}),
  ...(example === undefined ? {} : { example }),
});

/** Why a component of `level` can't be in a part rendered `here`. */
function notHereMessage(name: string, level: ComponentCode["level"], here: Here): string {
  const where = here === "host" ? "the host's page" : `a ${here} frame`;
  const fix =
    level === "trusted" ? "only the host's page runs trusted code" : here === "permissive" ? "a permissive frame runs only its own pack's code, and only the host's page holds permissive frames" : "only the host's page holds permissive frames";
  return `\`${name}\` is ${level} and can't be in ${where}: ${fix}`;
}

/** Why a component the host implements, of a pack below the trusted level, runs nowhere (decision 11). */
const hostImplementedMessage = ({ name, level }: ComponentCode): string =>
  `\`${name}\` is implemented by the host and its pack is ${level}: the host's own code runs only at the trusted level, in its page`;

/**
 * The components for a renderer in a part rendered `options.here`, as one object that stays the same as `set` changes
 * them, since a page reads it at each mount.
 *
 * @example
 * const mounts = new Mounts({ here: "permissive", inline: loaded.mounts, frame, report });
 * mounts.set(components);
 * createRegion(container, { components: mounts.mounts });
 */
export class Mounts {
  readonly #all = new MountSet();
  /** The document's mounts by name, for the renderer's `components`. */
  readonly mounts = this.#all.mounts;
  /** Each example's mounts by its number (spec §7.8), for the renderer's `examples`. */
  readonly examples = this.#all.examples;
  readonly #options: MountsOptions;
  /** The frames on the page, which get the document's code and theme again when they change. */
  readonly #frames = new Set<FramedUse>();
  #tokens: Readonly<Record<string, string>> = {};
  #scheme: Scheme | undefined;

  constructor(options: MountsOptions) {
    this.#options = options;
  }

  set(components: readonly ComponentCode[]): void {
    this.#all.clear();
    for (const component of components) {
      const mount = this.#mountOf(component);
      if (mount) this.#all.put(component, mount);
    }
    for (const frame of this.#frames) frame.code(components);
  }

  /** Gives every frame, and those made later, the page's theme tokens. */
  theme(tokens: Readonly<Record<string, string>>): void {
    this.#tokens = tokens;
    for (const frame of this.#frames) frame.theme(tokens);
  }

  /** Gives every frame, and those made later, the page's colour scheme. */
  scheme(scheme: Scheme): void {
    this.#scheme = scheme;
    for (const frame of this.#frames) frame.scheme(scheme);
  }

  /** Every frame on the page reads its use's box's type again: the host's theme changed around them. */
  restyle(): void {
    for (const frame of this.#frames) frame.restyle();
  }

  /** Gives every frame on the page the host's stylesheets; those made later get them from `frame`. */
  styles(urls: readonly string[]): void {
    for (const frame of this.#frames) frame.styles(urls);
  }

  /** The frames on the page now, for a window that waits for them to settle. */
  frames(): Iterable<FramedUse> {
    return this.#frames;
  }

  #mountOf(component: ComponentCode): Mount | undefined {
    const { here, inline, observer } = this.#options;
    // The sandbox's own components run wherever a use of them is: their code is the host's, shipped with every frame.
    const basic = basicOf(component.pack, component.name);
    if (basic) return basic;
    const rank = RANK[component.level];
    // Another permissive pack's component in a permissive frame comes without its code: it is never run here (Q2).
    if (here === "permissive" && component.level === "permissive" && !hasCode(component)) return this.#notHere(component);
    // Any other one below the trusted level without code is a component the host implements: the host's page's own code.
    if (component.level !== "trusted" && rank <= RANK[here] && !hasCode(component)) return this.#notHere(component, hostImplementedMessage(component));
    if (rank === RANK[here]) {
      const mount = inline.get(component);
      return mount && observer ? timed(component.name, mount, observer) : mount;
    }
    if (rank > RANK[here]) return this.#notHere(component);
    return this.#framed(component);
  }

  #notHere({ name, level }: ComponentCode, message = notHereMessage(name, level, this.#options.here)): Mount {
    return (target, { fallback }) => {
      target.replaceChildren(fallback.element);
      this.#options.report(name, "not-here", message);
    };
  }

  #framed(component: ComponentCode): Mount {
    return rendersSlots((target, { node, inputs, fallback, expand, expanded }) => {
      const frame = this.#options.frame(target, node, inputs, component, fallback.element, expand);
      /** Whether the frame was last told its box is over the window. */
      let told = expanded;
      this.#frames.add(frame);
      if (Object.keys(this.#tokens).length > 0) frame.theme(this.#tokens);
      if (this.#scheme) frame.scheme(this.#scheme);
      frame.failed((message, reason) => {
        this.#frames.delete(frame);
        frame.destroy?.();
        target.replaceChildren(fallback.element);
        this.#options.report(component.name, reason, message);
      });
      return {
        // An update for the box over the window or back changes nothing else: the frame is told, its part not sent again.
        update: (next, nextInputs, context) => {
          if (context.expanded === told) {
            frame.update?.(next, nextInputs, context);
            return;
          }
          told = context.expanded;
          frame.expanded(told);
        },
        destroy: () => {
          this.#frames.delete(frame);
          frame.destroy?.();
        },
      };
    });
  }
}
