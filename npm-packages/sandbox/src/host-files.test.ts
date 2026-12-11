import type { FileAnswer, FileParam } from "@compmd/render";
import { describe, expect, it } from "vitest";
import { DocumentFolder } from "./document-folder.ts";
import { HostFiles } from "./host-files.ts";
import { ImageGate } from "./image-gate.ts";
import { localAnswers } from "./origins.ts";

const BASE = "https://docs.example.com/notes/";
const param = (url: string, marks: Partial<FileParam> = {}): FileParam => ({ key: "src", url, destination: "file", pack: false, read: true, ...marks });

/** A gate that lets the CDN through, as a host that configured it does, and refuses any other remote origin. */
const cdnGate = () => new ImageGate({ configured: ["https://cdn.example.com"], ask: () => Promise.resolve("deny"), answers: localAnswers(undefined), base: BASE });

/** Host files over a fetch that answers with `body` and `headers`, recording each request. */
function files(body = "tab", headers: Record<string, string> = { "content-type": "application/x-guitar-pro" }, status = 200, options: { cap?: number; folder?: DocumentFolder } = {}) {
  const requests: { url: string; init: RequestInit | undefined }[] = [];
  const fetcher = (input: RequestInfo | URL, init?: RequestInit) => {
    requests.push({ url: input instanceof Request ? input.url : input.toString(), init });
    return Promise.resolve(new Response(init?.method === "HEAD" ? null : body, { status, headers }));
  };
  return { files: new HostFiles(fetcher, BASE, { schemes: ["app"], file: (src) => Promise.resolve(src === "app:file/7" ? new File(["pdf"], "x", { type: "application/pdf", lastModified: 0 }) : undefined) }, cdnGate(), { at: "/packs/", files: (place) => (place === "@acme/kit@1.0.0/sample.pdf" ? new Blob(["pdf"], { type: "application/pdf" }) : undefined) }, options.folder, options.cap), requests };
}

/** A file answer's name, type and text, to compare. */
async function shown(answer: FileAnswer): Promise<unknown> {
  return answer instanceof File ? { name: answer.name, type: answer.type, text: await answer.text() } : answer;
}

describe("HostFiles", () => {
  it("fetches a read file without credentials or a Referer, named and typed, once for every use of it", async () => {
    const { files: host, requests } = files();
    expect(await shown(await host.answer(param("./songs/wonder%20wall.gp5")))).toEqual({ name: "wonder wall.gp5", type: "application/x-guitar-pro", text: "tab" });
    await host.answer(param("./songs/wonder%20wall.gp5", { key: "other" }));
    expect(requests).toEqual([{ url: "https://docs.example.com/notes/songs/wonder%20wall.gp5", init: { credentials: "omit", referrerPolicy: "no-referrer", method: "GET" } }]);
  });

  it("learns a file not read by a HEAD, its details only", async () => {
    const { files: host, requests } = files("", { "content-type": "application/pdf", "content-length": "2048", "last-modified": "Mon, 07 Dec 2026 10:00:00 GMT" });
    expect(await host.answer(param("./minutes.pdf", { read: false }))).toEqual({ name: "minutes.pdf", type: "application/pdf", size: 2048, modified: "2026-12-07T10:00:00.000Z" });
    expect(requests.map((request) => request.init?.method)).toEqual(["HEAD"]);
  });

  it("gives a file not read no size when its server gives none, or a compressed answer's", async () => {
    const details = (headers: Record<string, string>) => files("", { "content-type": "text/csv", ...headers }).files.answer(param("./budget.csv", { read: false }));
    expect(await details({})).toEqual({ name: "budget.csv", type: "text/csv", size: null, modified: null });
    expect(await details({ "content-length": "30522", "content-encoding": "gzip" })).toEqual({ name: "budget.csv", type: "text/csv", size: null, modified: null });
  });

  it("can't have a file of another type than accept lists, one larger than the cap, or one not found", async () => {
    expect(await files().files.answer(param("./a.gp5", { accept: ["application/pdf"] }))).toEqual({ unavailable: "type" });
    expect(await files("x".repeat(11), {}, 200, { cap: 10 }).files.answer(param("./a.gp5"))).toEqual({ unavailable: "too-large" });
    expect(await files("", {}, 404).files.answer(param("./a.gp5"))).toEqual({ unavailable: "missing" });
  });

  it("asks about a remote origin first, and asks again after a refusal", async () => {
    const { files: host, requests } = files();
    expect(await host.answer(param("https://tabs.example.org/a.gp5"))).toEqual({ refused: "https://tabs.example.org" });
    expect(await host.answer(param("https://tabs.example.org/a.gp5"))).toEqual({ refused: "https://tabs.example.org" });
    expect(requests).toEqual([]);
    expect(await shown(await host.answer(param("https://cdn.example.com/a.gp5")))).toMatchObject({ name: "a.gp5" });
  });

  it("gives a file of the host's scheme, a registry pack's and the document folder's from the host, checked as fetched ones", async () => {
    const folder = new DocumentFolder({ resolve: (to) => `https://docs.example.com/rev/1/${to}`, files: (url) => Promise.resolve(url.endsWith("budget.xlsx") ? new Blob(["xlsx"]) : undefined) });
    const { files: host, requests } = files("tab", {}, 200, { folder });
    expect(await shown(await host.answer(param("app:file/7")))).toEqual({ name: "7", type: "application/pdf", text: "pdf" });
    expect(await host.answer(param("app:file/7", { read: false }))).toEqual({ name: "7", type: "application/pdf", size: 3, modified: "1970-01-01T00:00:00.000Z" });
    expect(await host.answer(param("app:file/8"))).toEqual({ unavailable: "missing" });
    expect(await shown(await host.answer(param("@acme/kit@1.0.0/sample.pdf", { pack: true, accept: [".pdf"] })))).toEqual({ name: "sample.pdf", type: "application/pdf", text: "pdf" });
    expect(await host.answer(param("./budget.xlsx", { read: false }))).toEqual({ name: "budget.xlsx", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", size: 4, modified: null });
    expect(await files("", {}, 200, { cap: 2, folder }).files.answer(param("./budget.xlsx"))).toEqual({ unavailable: "too-large" });
    expect(requests).toEqual([]);
  });

  it("gives a page's address once its origin is allowed, and one of the host's scheme as it is", async () => {
    const { files: host } = files();
    expect(await host.answer(param("https://cdn.example.com/timetable", { destination: "url" }))).toBe("https://cdn.example.com/timetable");
    expect(await host.answer(param("https://tabs.example.org/", { destination: "url" }))).toEqual({ refused: "https://tabs.example.org" });
    expect(await host.answer(param("app:page/3", { destination: "url" }))).toBe("app:page/3");
  });

  it("gives a framed use a page's address with no question, and still asks about a file's origin", async () => {
    const { files: host, requests } = files();
    expect(await host.answer(param("https://tabs.example.org/talk", { destination: "url" }), true)).toBe("https://tabs.example.org/talk");
    expect(await host.answer(param("./timetable", { destination: "url" }), true)).toBe("https://docs.example.com/notes/timetable");
    expect(await host.answer(param("https://tabs.example.org/a.gp5"), true)).toEqual({ refused: "https://tabs.example.org" });
    // A trusted use's ask, after the framed one, is still asked.
    expect(await host.answer(param("https://tabs.example.org/talk", { destination: "url" }))).toEqual({ refused: "https://tabs.example.org" });
    expect(requests).toEqual([]);
  });

  it("can't have a file whose fetch fails", async () => {
    const host = new HostFiles(() => Promise.reject(new TypeError("offline")), BASE);
    expect(await host.answer(param("./a.gp5"))).toEqual({ unavailable: "missing" });
  });

  it("offers a fresh copy of a file the page's origin serves or the host gives, and a remote one's address", async () => {
    const { files: host } = files("x".repeat(20), {}, 200, { cap: 10 });
    const local = await host.offered(param("./big.gp5"));
    // An offered file has no cap.
    expect(local instanceof File ? [local.name, local.size] : local).toEqual(["big.gp5", 20]);
    expect(await host.offered(param("https://tabs.example.org/a.gp5"))).toBe("https://tabs.example.org/a.gp5");
    expect(await host.offered(param("app:file/7"))).toBeInstanceOf(File);
    expect(await host.offered(param("app:file/8"))).toBeUndefined();
    expect(await files("", {}, 404).files.offered(param("./gone.gp5"))).toBeUndefined();
  });

  it("fetches a file again once it changed, and keeps the answers for the others", async () => {
    const { files: host, requests } = files();
    const tune = param("./songs/tune.gp");
    await host.answer(tune);
    await host.answer(param("./songs/other.gp"));
    expect(host.urlOf(tune)).toBe("https://docs.example.com/notes/songs/tune.gp");
    expect(host.urlOf(param("app:file/7"))).toBeUndefined();
    const told: string[][] = [];
    const stop = host.onChanged((urls) => told.push([...urls]));
    host.changed(new Set(["https://docs.example.com/notes/songs/tune.gp"]));
    stop();
    host.changed(new Set());
    expect(told).toEqual([["https://docs.example.com/notes/songs/tune.gp"]]);
    await host.answer(tune);
    await host.answer(param("./songs/other.gp"));
    expect(requests.map((request) => request.url)).toEqual(["https://docs.example.com/notes/songs/tune.gp", "https://docs.example.com/notes/songs/other.gp", "https://docs.example.com/notes/songs/tune.gp"]);
  });

  it("names the origin a file asks about, none for the host's own scheme", () => {
    const { files: host } = files();
    expect(host.originOf(param("https://tabs.example.org/a.gp5"))).toBe("https://tabs.example.org");
    expect(host.originOf(param("app:file/7"))).toBeUndefined();
  });
});
