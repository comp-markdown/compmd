// A listed pack's demo on its page of the Components page (docs/pack-index.md, decision 17): the demo's files from the
// index, the pack it imports fetched from npm by the reader's browser, as the playground fetches one, and the page drawn
// in the sandbox's strict frame. The page's configuration (`../compmd.config.json`) gives the registry and nothing of
// the site's own: a reader's packs are no more trusted here than in the playground.
import { init, OpenDocument, type Request } from "@compmd/processor";
import { demoFiles, resolvePacks, type Demo } from "@compmd/registry";
import { createSandbox } from "@compmd/sandbox";
import { registry, request as configured, sandbox } from "virtual:compmd";

/** The host styles the site serves beside the playground: the page's look is the reference one, as the site's examples'. */
const HOST_STYLES = new URL("../playground/host-styles/", location.href).href;

/** A drawn demo: why its packs couldn't all be had, and what removes it. */
export interface DrawnDemo {
  problems: string[];
  destroy(): void;
}

/**
 * Draws `demo` in `container`: its packs fetched first, then the page in a strict frame, its uses' file params given
 * the demo's own files. Inputs the reader changes open it again with their values.
 */
export async function drawDemo(container: HTMLElement, demo: Demo): Promise<DrawnDemo> {
  await init();
  const base: Request = { ...configured, path: demo.path, files: demo.files, now: new Date().toISOString() };
  const resolved = registry ? await resolvePacks(base, { registries: registry.registries, fetch: registry.fetch }) : undefined;
  let inputs: Record<string, unknown> = {};
  let exampleInputs: Record<number, Record<string, unknown>> = {};
  const open = () => new OpenDocument({ ...(resolved?.request ?? base), inputs, exampleInputs });
  let document = open();
  const view = createSandbox({
    ...sandbox,
    page: "frame",
    stylesheets: [`${HOST_STYLES}reference.css`],
    ...(resolved ? { modules: resolved.modules, packFiles: resolved.files } : {}),
  }).open(container, { components: document.components, files: demoFiles(demo) });
  const reopen = () => {
    document.free();
    document = open();
    view.render(document.expanded);
  };
  view.on("set", ({ input, value }) => {
    inputs = { ...inputs, [input]: value };
    reopen();
  });
  view.on("exampleSet", ({ example, input, value }) => {
    exampleInputs = { ...exampleInputs, [example]: { ...exampleInputs[example], [input]: value } };
    reopen();
  });
  view.render(document.expanded);
  return {
    problems: resolved?.problems.map((problem) => problem.message) ?? [],
    destroy() {
      view.destroy();
      document.free();
    },
  };
}
