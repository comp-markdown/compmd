import type { ExpandedNode } from "@compmd/render";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImageGate } from "./image-gate.ts";
import { hostImages, PageImages } from "./images.ts";
import { localAnswers } from "./origins.ts";

const image = (url: string): ExpandedNode => ({ type: "paragraph", children: [{ type: "image", url, alt: "" }] });

const BASE = "https://docs.example.com/notes/";

/** A gate that lets the CDN's images through, as a host that configured it does. */
const cdnGate = () => new ImageGate({ configured: ["https://cdn.example.com"], ask: () => Promise.resolve("deny"), answers: localAnswers(undefined), base: BASE });

/** A fetch that answers every URL with an image, recording each request's URL and cache mode. */
function fetcher() {
  const requests: [string, RequestCache | undefined][] = [];
  const fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    requests.push([input instanceof Request ? input.url : input.toString(), init?.cache]);
    return Promise.resolve(new Response(new Blob(["x"], { type: "image/png" })));
  };
  return { fetch, requests };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a page frame's images whose files changed", () => {
  it("are the frame's images at the URLs that changed, fetched past the browser's cache once", async () => {
    const { fetch, requests } = fetcher();
    const images = new PageImages(fetch, BASE, { schemes: [] }, cdnGate());
    images.rendered({ type: "root", children: [image("./beds.jpg"), image("./shed.jpg"), image("https://cdn.example.com/a.png")] });
    expect(images.changed(new Set([`${BASE}beds.jpg`, "https://cdn.example.com/a.png", `${BASE}gone.jpg`]))).toEqual(["./beds.jpg", "https://cdn.example.com/a.png"]);
    await images.file("./beds.jpg");
    await images.file("./beds.jpg");
    await images.file("./shed.jpg");
    expect(requests).toEqual([
      [`${BASE}beds.jpg`, "reload"],
      [`${BASE}beds.jpg`, undefined],
      [`${BASE}shed.jpg`, undefined],
    ]);
  });
});

describe("host mode's images whose files changed", () => {
  it("ask the host for an image of its own schemes again, and give a new blob: URL", async () => {
    let calls = 0;
    const images = hostImages(
      ["app"],
      () => {
        calls += 1;
        return Promise.resolve(new Blob([String(calls)], { type: "image/png" }));
      },
      cdnGate(),
    );
    const first = await images("app:file/3");
    expect(await images("app:file/3")).toBe(first);
    const fresh = await images("app:file/3", true);
    expect(fresh).not.toBe(first);
    expect(calls).toBe(2);
  });

  it("fetch a remote image past the browser's cache, shown from a blob: URL, and from its src when that fails", async () => {
    const { fetch, requests } = fetcher();
    vi.stubGlobal("fetch", fetch);
    const images = hostImages([], undefined, cdnGate());
    expect(await images("https://cdn.example.com/a.png")).toBe("https://cdn.example.com/a.png");
    const fresh = await images("https://cdn.example.com/a.png", true);
    expect(typeof fresh === "string" && fresh.startsWith("blob:")).toBe(true);
    expect(requests).toEqual([["https://cdn.example.com/a.png", "reload"]]);
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
    expect(await images("https://cdn.example.com/b.png", true)).toBe("https://cdn.example.com/b.png");
  });
});
