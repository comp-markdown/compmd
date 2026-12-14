// The guard every Playwright test of the repository runs its browser under (Release 1.0's retrospective, R1): each
// request to an origin that isn't the test's own, a loopback address, is answered empty by the test and named, so a
// test fails on an outside request it didn't answer itself, rather than passing or failing with a service it doesn't
// control. A test's own `route` still answers what it expects: Playwright runs the routes added last first, and a
// page's before its context's, so the guard sees only what no route of the test's took.

import { outsideAnswer } from "./outside-answer.ts";

/** A request the guard is asked about, as Playwright's `Route` gives it. */
export interface GuardedRoute {
  request(): { url(): string; resourceType(): string };
  continue(): Promise<void>;
  fulfill(answer: { status: number; contentType?: string; body: string }): Promise<void>;
}

/** A browser context, as far as the guard uses one: Playwright's `BrowserContext` is one. */
export interface GuardedContext {
  route(url: (url: URL) => boolean, handler: (route: GuardedRoute) => Promise<void>): Promise<unknown>;
  newPage(): Promise<{ close(): Promise<void> }>;
  close(): Promise<void>;
}

/** A browser, as far as the guard uses one: Playwright's `Browser` is one. */
export interface GuardableBrowser {
  newContext(options?: never): Promise<GuardedContext>;
}

/** The hosts a test's own servers are on. */
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** The outside requests each guarded browser answered since `outsideOf` last read them. */
const answered = new WeakMap<object, string[]>();

/** The schemes of requests that reach a server; `blob:` and `data:` are the page's own, never the network. */
const NETWORK = new Set(["http:", "https:"]);

/**
 * Whether `url` is another site's: a request over the network to an address that isn't a loopback one, where the test's
 * own servers are. The guard answers those.
 *
 * @example
 * isOutside(new URL("https://www.youtube-nocookie.com/embed/abc")); // true
 * isOutside(new URL("http://localhost:4221/")); // false
 * isOutside(new URL("blob:null/9b574026-eb5b-462c-a75c-8e2bae67f1de")); // false
 */
export function isOutside(url: URL): boolean {
  return NETWORK.has(url.protocol) && !LOOPBACK.has(url.hostname);
}

/** Answers every outside request of `context` empty, recording it in `log`. */
async function guardContext(context: GuardedContext, log: string[]): Promise<void> {
  await context.route(
    isOutside,
    async (route) => {
      log.push(route.request().url());
      await route.fulfill(outsideAnswer(route.request().resourceType()));
    },
  );
}

/**
 * `browser`, every context it makes guarded: `newContext` and `newPage` (whose context its page's `close` closes, as
 * Playwright's does) answer each request to an origin outside the test's own servers empty, and record it for
 * `outsideOf`. Everything else is `browser`'s own.
 *
 * @example
 * browser = guardOutside(await chromium.launch());
 * afterEach(() => {
 *   expect(outsideOf(browser)).toEqual([]);
 * });
 */
export function guardOutside<B extends GuardableBrowser>(browser: B): B {
  const log: string[] = [];
  const newContext = async (options?: never): Promise<GuardedContext> => {
    const context = await browser.newContext(options);
    await guardContext(context, log);
    return context;
  };
  const newPage = async (options?: never) => {
    const context = await newContext(options);
    const page = await context.newPage();
    // Through `close` itself, not the page's close event, which fires too when the browser closes, its context gone.
    page.close = () => context.close();
    return page;
  };
  const guarded = new Proxy(browser, {
    get(target, property, receiver) {
      if (property === "newContext") return newContext;
      if (property === "newPage") return newPage;
      const value: unknown = Reflect.get(target, property, receiver);
      return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
    },
  });
  answered.set(guarded, log);
  return guarded;
}

/**
 * The outside requests `browser`'s pages made since the last call, none of which a test answered itself: a test
 * expects none. `browser` is one `guardOutside` gave.
 *
 * @example
 * expect(outsideOf(browser)).toEqual([]); // fails naming each address
 */
export function outsideOf(browser: object): string[] {
  const log = answered.get(browser);
  if (log === undefined) throw new Error("outsideOf: this browser isn't guarded; launch it through guardOutside");
  return log.splice(0);
}
