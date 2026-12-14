// Two origins, as a host has them: the host's page, and the frames' origin, which serves the component's frame and the
// player page. With `?frames=same` the frames are on the host's own origin, under `/frames/`, as on a static host with
// one origin; otherwise on a second origin. Each page has the headers the design gives it.
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { join } from "node:path";

export const HOST = "http://localhost:4811";
export const FRAMES = "http://localhost:4812";

const PAGES = join(import.meta.dirname, "pages");

/** The frames' origin a host page uses, by its `frames` query. */
export const framesOf = (url: URL): string => (url.searchParams.get("frames") === "same" ? `${HOST}/frames` : FRAMES);

/** What each file is served with: its type, and its policy. */
function headersOf(path: string, frames: string): Record<string, string> {
  const origin = frames === "direct" ? "" : new URL(frames).origin;
  const type = path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" : "text/html";
  const headers: Record<string, string> = { "content-type": type, "cache-control": "no-store" };
  if (path === "/host.html" && frames === "direct") {
    // The control: today's host page, which frames the provider's page itself, under no policy.
  } else if (path === "/host.html") {
    // `cspFor`'s `frame-src`: the frames' origin, and nothing else.
    // A host's own styles, inline ones too, as a host's page has them; `cspFor` says nothing of styles.
    headers["content-security-policy"] = `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-src ${origin}/; frame-ancestors 'none'`;
  } else if (path.endsWith("/component.html")) {
    headers["content-security-policy"] = `sandbox allow-scripts; default-src 'none'; script-src ${origin}/`;
  } else if (path.endsWith("/player.html")) {
    // No `sandbox` here: WebKit refuses `allow-presentation` in a header's (an error in its console), and a header
    // can't ask what the browser knows, as the attribute's `supports` does. The `iframe`'s flags apply; opened on its
    // own, the page has no parent, so it frames nothing. The first run had the player's flags here.
    headers["content-security-policy"] = `default-src 'none'; script-src ${origin}/; style-src ${origin}/; frame-src https: http:`;
  }
  return headers;
}

/** Serves `pages/` on both origins; a host page's `frames` query says where its frames are. */
export function serve(): Promise<Server[]> {
  const handler = (base: string) =>
    createServer((request, response) => {
      const url = new URL(request.url ?? "/", base);
      const path = url.pathname.replace(/^\/frames\//, "/");
      const file = path === "/" ? "/host.html" : path;
      try {
        const body = readFileSync(join(PAGES, file));
        const control = file === "/host.html" && url.searchParams.get("frames") === "direct";
        const frames = control ? "direct" : file === "/host.html" ? framesOf(url) : base === FRAMES ? FRAMES : `${HOST}/frames`;
        response.writeHead(200, headersOf(file, frames));
        response.end(body);
      } catch {
        response.writeHead(404, { "content-type": "text/plain" });
        response.end("not found");
      }
    });
  const servers = [handler(HOST).listen(4811), handler(FRAMES).listen(4812)];
  return Promise.resolve(servers);
}
