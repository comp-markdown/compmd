// The language server's preview page (docs/editor-support.md, decision 8): `@compmd/devtools`'s preview, full window,
// on the routes the server serves beside it, under the page's path with its token: `events`, the changes in the
// writer's editor and in the files the page was served; `request.json`, the document's request but its text, with the files and packs it reads;
// `registry/`, the proxy of the registries its configuration names; `files/`, the project's files, which the
// document's relative addresses (its images, its fonts) are read against, as on a site, and which its uses' state
// files are written to with `PUT` in the reader's own project (docs/component-state.md, decision 1).

import { mountPreview, projectFileUrl } from "@compmd/devtools";
import type { Request } from "@compmd/processor";
import type { ViewOptions } from "@compmd/sandbox";
import { sandbox } from "virtual:compmd";

/** The URL of the server's route `path`, beside the page. */
const route = (path: string): string => new URL(path, new URL(".", location.href)).href;

/** The document's request but its text, as the server gives it now, rendered at the reader's time. */
async function request(): Promise<Request> {
  const response = await fetch(route("request.json"));
  if (!response.ok) throw new Error(`request.json: ${String(response.status)} ${response.statusText}`);
  const given = (await response.json()) as Omit<Request, "now">;
  return { ...given, now: new Date().toISOString() };
}

/**
 * The page's base, the document's folder under `files/`: its relative addresses load from the project, as beside it on
 * a site. The page's own routes are read against its address, not its base, so they stay where they are.
 */
function baseAtFolderOf(path: string): void {
  const base = document.createElement("base");
  base.href = projectFileUrl(path.slice(0, path.lastIndexOf("/") + 1), route("files/"));
  document.head.prepend(base);
}

// The document is processed before its preview opens; if its request can't be had, the page still opens, and says why.
const opened = await request().catch(() => undefined);
if (opened) baseAtFolderOf(opened.path);

/**
 * What the server gives the page first in its head: the frames' origin, as `createSandbox` reads it, and whether the
 * document is in a folder the editor opened, the reader's own (docs/component-state.md, decision 18).
 */
const given = (globalThis as { __COMPMD__?: { origin?: string; own?: boolean } }).__COMPMD__;
const frames = given?.origin ?? location.origin;

/**
 * The page's uses' state files, written beside the document with `PUT` under `files/`, which the server takes only in
 * the reader's own project; elsewhere they are in `view`.
 */
const stateFiles: ViewOptions["stateFiles"] = {
  write: async (param, contents) => {
    const url = new URL(param.url, document.baseURI);
    if (!url.href.startsWith(route("files/"))) throw new Error(`${param.url} isn't a file of the project`);
    const response = await fetch(url, { method: "PUT", body: contents });
    if (!response.ok) throw new Error(`the preview's server didn't write ${param.url}: ${await response.text()}`);
  },
  viewReason: () => (given?.own === true ? undefined : "not-own"),
};

// In an element of its own: the sandbox asks about a data origin with a dialog in the body, which a body holding the
// preview's shadow root wouldn't show.
const element = document.getElementById("preview");
if (!element) throw new Error("the preview's page has no #preview");
mountPreview(element, {
  // In host mode, so a permissive use, an embed's player among them, runs in a frame of its own as on a site; and with no
  // trusted component, which would run in this page, beside the project's files (docs/editor-support.md, decision 8).
  sandbox: { ...sandbox, page: "host", trusted: {} },
  // The host styles the writer tries, from the frames' origin, as a frame loads a host's stylesheet.
  hostStyles: `${frames}/host-styles/`,
  events: route("events"),
  files: route("files/"),
  request,
  // A pack the request doesn't hold yet, through the server's proxy of the configuration's registries.
  registries: { registries: { "*": route("registry/") }, fetch: "host" },
  stateFiles,
});
