import { describe, expect, it } from "vitest";
import { RequestLog } from "./request-log.ts";

/** A log on a clock the test moves. */
function logAt(): { log: RequestLog; at: (ms: number) => void } {
  let now = 0;
  return { log: new RequestLog(() => now), at: (ms) => (now = ms) };
}

const PAGE = { type: "fetch", from: "http://localhost/blog/" };

describe("RequestLog", () => {
  it("keeps a URL asked for twice as two requests, the second open once the first is answered", () => {
    const { log } = logAt();
    const first = {};
    const second = {};
    log.started(first, { url: "http://localhost/a.json", ...PAGE });
    log.started(second, { url: "http://localhost/a.json", ...PAGE });
    log.ended(first);
    expect(log.open().map((request) => request.url)).toEqual(["http://localhost/a.json"]);
    log.ended(second);
    expect(log.open()).toEqual([]);
  });

  it("is quiet from the last request's end, and not while one is open", () => {
    const { log, at } = logAt();
    at(200);
    expect(log.quietFor()).toBe(200);
    const first = {};
    log.started(first, { url: "http://localhost/a.json", ...PAGE });
    at(1_000);
    expect(log.quietFor()).toBe(0);
    log.ended(first);
    at(1_800);
    expect(log.quietFor()).toBe(800);
  });

  it("is quiet again after a late request, however long it was quiet before", () => {
    const { log, at } = logAt();
    at(800);
    const late = {};
    log.started(late, { url: "http://localhost/late.json", ...PAGE });
    at(810);
    log.ended(late);
    expect(log.quietFor()).toBe(0);
    at(1_310);
    expect(log.quietFor()).toBe(500);
  });

  it("names each open request with where it came from and how long it has been open", () => {
    const { log, at } = logAt();
    log.started({}, { url: "http://localhost/feed", type: "eventsource", from: "service worker http://localhost/sw.js" });
    at(31_000);
    expect(log.report(30_000)).toBe(
      "open: http://localhost/feed (eventsource, from service worker http://localhost/sw.js, open 31000 ms)\nstarted in the last 30000 ms: 0",
    );
  });

  it("names the requests started lately, the latest first, so a page that keeps asking says what it asks for", () => {
    const { log, at } = logAt();
    const old = {};
    log.started(old, { url: "http://localhost/old", ...PAGE });
    log.ended(old);
    for (const ms of [5_000, 30_000]) {
      at(ms);
      const request = {};
      log.started(request, { url: `http://localhost/poll?${String(ms)}`, ...PAGE });
      at(ms + 100);
      log.ended(request);
    }
    at(31_000);
    expect(log.report(30_000)).toBe(
      "open: none\nstarted in the last 30000 ms: 2, the latest: http://localhost/poll?30000 (fetch, from http://localhost/blog/, 1000 ms ago, took 100 ms); http://localhost/poll?5000 (fetch, from http://localhost/blog/, 26000 ms ago, took 100 ms)",
    );
  });

  it("names at most ten of them", () => {
    const { log, at } = logAt();
    for (let ms = 0; ms < 12; ms += 1) {
      at(ms);
      log.started({}, { url: `http://localhost/${String(ms)}`, ...PAGE });
    }
    const latest = log.report(30_000).split("\n")[1] ?? "";
    expect(latest).toMatch(/^started in the last 30000 ms: 12, the latest: http:\/\/localhost\/11 /);
    expect(latest.split("; ")).toHaveLength(10);
  });
});
