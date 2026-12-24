// The language server's preview page (docs/editor-support.md, decision 8): `@compmd/devtools`'s preview, full window, at
// its document's path under the project's `files/`, so the document's relative addresses are read as on a site: its images
// and fonts are the project's files, and a link to another document is that document's page. It reads the routes the
// server gives it: `events`, the changes in the writer's editor and in the files the page was served; `request`, the
// document's request but its text, with the files and packs it reads; `registry`, the proxy of the registries its
// configuration names; `files`, the project's files, which its uses' state files are written to with `PUT` in the
// reader's own project (docs/component-state.md, decision 1); and `wiki`, where a wiki link leads.

import { mountPreview } from "@compmd/devtools";
import type { Request } from "@compmd/processor";
import type { ViewOptions } from "@compmd/sandbox";
import { sandbox } from "virtual:compmd";

/** What the server gives the page first in its head. */
interface PageContext {
  /** The frames' origin, with the project's path on it. */
  origin: string;
  /** Whether the document is in a folder the editor opened, the reader's own (docs/component-state.md, decision 18). */
  own: boolean;
  /** The routes, by their path; `wiki` only while wiki links are followed. */
  routes: { events: string; request: string; registry: string; files: string; wiki: string | null };
}

const { origin, own, routes } = (globalThis as unknown as { __COMPMD__: PageContext }).__COMPMD__;

/** The full URL of the route at `path`. */
const route = (path: string): string => new URL(path, location.origin).href;
const files = route(routes.files);

// Its name in the browser's tabs and history, where the pages of a project are side by side.
document.title = decodeURIComponent(location.pathname.slice(location.pathname.lastIndexOf("/") + 1));

/** The document's request but its text, as the server gives it now, rendered at the reader's time. */
async function request(): Promise<Request> {
  const response = await fetch(route(routes.request));
  if (!response.ok) throw new Error(`${String(response.status)} ${await response.text()}`);
  const given = (await response.json()) as Omit<Request, "now">;
  return { ...given, now: new Date().toISOString() };
}

/**
 * The page's uses' state files, written beside the document with `PUT` under `files/`, which the server takes only in
 * the reader's own project; elsewhere they are in `view`.
 */
const stateFiles: ViewOptions["stateFiles"] = {
  write: async (param, contents) => {
    const url = new URL(param.url, document.baseURI);
    if (!url.href.startsWith(files)) throw new Error(`${param.url} isn't a file of the project`);
    const response = await fetch(url, { method: "PUT", body: contents });
    if (!response.ok) throw new Error(`the preview's server didn't write ${param.url}: ${await response.text()}`);
  },
  viewReason: () => (own ? undefined : "not-own"),
};

const { wiki } = routes;

// In an element of its own: the sandbox asks about a data origin with a dialog in the body, which a body holding the
// preview's shadow root wouldn't show.
const element = document.getElementById("preview");
if (!element) throw new Error("the preview's page has no #preview");
mountPreview(element, {
  // In host mode, so a permissive use, an embed's player among them, runs in a frame of its own as on a site; and with no
  // trusted component, which would run in this page, beside the project's files (docs/editor-support.md, decision 8).
  sandbox: { ...sandbox, origin, page: "host", trusted: {} },
  // The host styles the writer tries, from the frames' origin, as a frame loads a host's stylesheet.
  hostStyles: `${origin}/host-styles/`,
  events: route(routes.events),
  files,
  request,
  // A pack the request doesn't hold yet, through the server's proxy of the configuration's registries.
  registries: { registries: { "*": route(routes.registry) }, fetch: "host" },
  ...(wiki === null ? {} : { wikiLink: (target: string) => `${route(wiki)}?to=${encodeURIComponent(target)}` }),
  stateFiles,
});
