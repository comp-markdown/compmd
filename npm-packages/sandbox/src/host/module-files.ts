// A pack's module downloaded once per page (docs/performance.md, decision 4). Chromium keeps nothing a strict frame
// loads, so each frame would download it again, on every visit: there the host's page fetches the file and gives it to
// the frames, as it does a registry pack's. Other browsers cache it for the frames, which load it faster by its URL.

import { CHROMIUM } from "../chromium.ts";
import { withoutCode } from "../mounts.ts";
import type { ComponentCode, Runnable } from "../protocol/messages.ts";

type ByUrl = Extract<Runnable, { module: unknown }>;

/** The files the page fetched, by their URL and hash. */
const files = new Map<string, Promise<Blob | undefined>>();

/**
 * The file at `url`, which the browser gives only when it matches `integrity`; `undefined` when the page can't have it
 * (its policy, the network, another file): the frame then loads it by its URL, checks it again, and says why it can't.
 */
function fileOf(url: string, integrity: string): Promise<Blob | undefined> {
  const key = `${url}\n${integrity}`;
  let file = files.get(key);
  if (!file) {
    file = fetch(url, { integrity }).then(
      (answer) => (answer.ok ? answer.blob() : undefined),
      () => undefined,
    );
    files.set(key, file);
  }
  return file;
}

/** A built module by its URL; one compiled ahead keeps its URL, since its styles are read from the module it loads. */
const isBuilt = (component: ComponentCode): component is ByUrl => "module" in component && component.binding === undefined;

async function withFile(component: ByUrl, base: string): Promise<ComponentCode> {
  const url = new URL(component.module.url, base).href;
  const code = await fileOf(url, component.module.integrity);
  return code ? { ...withoutCode(component), binding: "plain", code, place: url } : component;
}

/**
 * `components` for a frame whose document is at `base`, each built module as its file; `undefined` when they go as they
 * are, by their URLs.
 */
export function withModuleFiles(components: readonly ComponentCode[], base: string, chromium = CHROMIUM): Promise<ComponentCode[]> | undefined {
  if (!chromium || !components.some(isBuilt)) return undefined;
  return Promise.all(components.map((component) => (isBuilt(component) ? withFile(component, base) : Promise.resolve(component))));
}
