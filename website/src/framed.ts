// A document of the page rendered through a sandbox, as a host renders it, in host mode: in this page, the site's own
// trusted components inline (its `stars`) and every other component, JSX, Svelte or JavaScript, in a strict frame of its
// own. The frame documents and the site's packs are the site's own, from `@compmd/vite`; the page processes the document
// and gives the sandbox its tree and its components.
import { init, OpenDocument } from "@compmd/processor";
import { createSandbox } from "@compmd/sandbox";
import { request, sandbox } from "virtual:compmd";
import { changed, type LiveDocument } from "./live.ts";

/** The host styles the site serves beside the playground, from this page: the page's look is the reference one. */
const HOST_STYLES = new URL("playground/host-styles/", location.href).href;

/**
 * Renders the document `path`, whose text is `text`, in `container`; `files` are the other files it reads. `onShown` is
 * called once the page shows with its components, which load after it renders: until then its places would show empty.
 * Gives what closes it.
 */
export async function renderInSandbox(container: HTMLElement, path: string, text: string, files: Record<string, string>, onShown: () => void): Promise<() => void> {
  const kept = await keepInSandbox(container, path, text, files, onShown);
  return () => {
    kept.destroy();
  };
}

/**
 * As {@link renderInSandbox}, and kept open for edits, as the hero is: each edit of the text renders what it changed, and
 * gives the document's diagnostics.
 */
export async function keepInSandbox(container: HTMLElement, path: string, text: string, files: Record<string, string>, onShown: () => void): Promise<LiveDocument> {
  await init();
  let inputs: Record<string, unknown> = {};
  /** What the reader set in each example (spec §7.8), by its number: the example's own, never the document's inputs. */
  let exampleInputs: Record<number, Record<string, unknown>> = {};
  const open = () => new OpenDocument({ ...request, path, files: { ...files, [path]: text }, now: new Date().toISOString(), inputs, exampleInputs });
  let document = open();
  const view = createSandbox({ ...sandbox, page: "host", stylesheets: [`${HOST_STYLES}reference.css`] }).open(container, {
    components: document.components,
  });
  let rendered = false;
  let loaded = false;
  const showIfReady = () => {
    if (rendered && loaded) onShown();
  };
  view.on("loaded", () => {
    loaded = true;
    showIfReady();
  });
  view.on("rendered", () => {
    rendered = true;
    showIfReady();
  });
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
    edit(next) {
      const [start, end, inserted] = changed(text, next);
      text = next;
      const { splice, diagnostics, components } = document.edit(start, end, inserted);
      if (components) void view.components(components);
      view.splice([splice]);
      return diagnostics;
    },
    destroy() {
      view.destroy();
      document.free();
    },
  };
}
