import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { guardOutside, isOutside, outsideOf, type GuardedContext, type GuardedRoute } from "./guard-outside.ts";

/** What a fake context's guard did with each request it was asked about. */
type Outcome = { continued: string } | { fulfilled: string; status: number };

/** A fake browser whose contexts send each `requests` address through the guard's route, recording what it did. */
function fakeBrowser(requests: readonly [string, string][]) {
  const outcomes: Outcome[] = [];
  const closed: string[] = [];
  const context = (name: string): GuardedContext => ({
    async route(matches, handler) {
      for (const [address, resourceType] of requests) {
        if (!matches(new URL(address))) {
          outcomes.push({ continued: address });
          continue;
        }
        const route: GuardedRoute = {
          request: () => ({ url: () => address, resourceType: () => resourceType }),
          continue: () => Promise.resolve(),
          fulfill: (answer) => {
            outcomes.push({ fulfilled: address, status: answer.status });
            return Promise.resolve();
          },
        };
        await handler(route);
      }
    },
    newPage: () => Promise.resolve({ close: () => Promise.reject(new Error("the page's own close, which the guard replaces")) }),
    close: () => {
      closed.push(name);
      return Promise.resolve();
    },
  });
  const browser = { newContext: () => Promise.resolve(context("context")), version: () => "1.0" };
  return { browser, outcomes, closed };
}

describe("guardOutside", () => {
  it("answers each outside request empty and names it, and lets the test's own servers through", async () => {
    const { browser, outcomes } = fakeBrowser([
      ["http://localhost:4221/", "document"],
      ["https://www.youtube-nocookie.com/embed/abc", "document"],
      ["https://fonts.example/font.woff2", "font"],
    ]);
    const guarded = guardOutside(browser);
    await guarded.newContext();
    assert.deepEqual(outcomes, [
      { continued: "http://localhost:4221/" },
      { fulfilled: "https://www.youtube-nocookie.com/embed/abc", status: 200 },
      { fulfilled: "https://fonts.example/font.woff2", status: 204 },
    ]);
    assert.deepEqual(outsideOf(guarded), ["https://www.youtube-nocookie.com/embed/abc", "https://fonts.example/font.woff2"]);
  });

  it("names each request once: a second read has only what came since", async () => {
    const { browser } = fakeBrowser([["https://outside.example/", "image"]]);
    const guarded = guardOutside(browser);
    await guarded.newContext();
    assert.equal(outsideOf(guarded).length, 1);
    assert.deepEqual(outsideOf(guarded), []);
  });

  it("guards newPage's context too, which the page's close closes, and nothing else", async () => {
    const { browser, closed } = fakeBrowser([["https://outside.example/", "script"]]);
    const guarded = guardOutside(browser) as typeof browser & { newPage(): Promise<{ close(): Promise<void> }> };
    const page = await guarded.newPage();
    assert.deepEqual(outsideOf(guarded), ["https://outside.example/"]);
    assert.deepEqual(closed, []);
    await page.close();
    assert.deepEqual(closed, ["context"]);
  });

  it("leaves the browser's other members as they are", () => {
    assert.equal(guardOutside(fakeBrowser([]).browser).version(), "1.0");
  });

  it("refuses to read a browser it didn't guard", () => {
    assert.throws(() => outsideOf({}), /isn't guarded/);
  });
});

describe("isOutside", () => {
  it("is a request over the network to an address that isn't a loopback one", () => {
    for (const address of ["https://localhost.example/", "https://registry.npmjs.org/", "http://frames.invalid/"]) assert.equal(isOutside(new URL(address)), true, address);
  });

  it("is never a loopback address, on any port, nor the page's own blob or data address", () => {
    for (const address of ["http://localhost:4221/", "http://127.0.0.1:5173/x", "http://[::1]:8080/", "blob:null/9b574026-eb5b-462c-a75c-8e2bae67f1de", "data:text/javascript,"]) {
      assert.equal(isOutside(new URL(address)), false, address);
    }
  });
});
