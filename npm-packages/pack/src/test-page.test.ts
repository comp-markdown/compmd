import { afterEach, describe, expect, it, vi } from "vitest";
import { clickIn, problemsOn, providerFrame, providerFrameCount, type ClickTarget, type PageEvents, type PlayerPages } from "./test-page.ts";

/** An element whose frame sees the pointer from its `seenFrom`th move on, and what was done to it, in order. */
function targetSeen(seenFrom: number): ClickTarget & { done: string[] } {
  const done: string[] = [];
  const moves = () => done.filter((step) => step === "hover").length;
  return {
    done,
    hover: () => Promise.resolve(done.push("hover")),
    evaluate: (read) => Promise.resolve(read({ matches: (selector: string) => selector === ":hover" && moves() >= seenFrom } as Element)),
    click: () => Promise.resolve(done.push("click")),
  };
}

describe("clickIn", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("clicks an element its frame sees the pointer over at once, after one move", async () => {
    const target = targetSeen(1);
    await clickIn(target);
    expect(target.done).toEqual(["hover", "click"]);
  });

  it("moves the pointer again while the frame hasn't seen it, and clicks only once it has", async () => {
    const target = targetSeen(3);
    await clickIn(target);
    expect(target.done).toEqual(["hover", "hover", "hover", "click"]);
  });

  it("fails without clicking when the frame never sees the pointer, saying so", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const target = targetSeen(Infinity);
    const hover = target.hover.bind(target);
    target.hover = () => {
      vi.advanceTimersByTime(1_000);
      return hover();
    };
    await expect(clickIn(target)).rejects.toThrow("the element's frame never saw the pointer over it");
    expect(target.done).not.toContain("click");
    expect(target.done.length).toBe(5);
  });
});

/** A page that logs `messages` and throws `errors` once it is watched. */
function pageThat(messages: [type: string, text: string][], errors: string[]): PageEvents & { happen(): void } {
  const consoles: ((message: { type(): string; text(): string }) => void)[] = [];
  const thrown: ((error: Error) => void)[] = [];
  return {
    on(event: "console" | "pageerror", listener: never) {
      if (event === "console") consoles.push(listener);
      else thrown.push(listener);
    },
    happen() {
      for (const [type, text] of messages) for (const listener of consoles) listener({ type: () => type, text: () => text });
      for (const message of errors) for (const listener of thrown) listener(new Error(message));
    },
  };
}

describe("problemsOn", () => {
  it("has every error the browser logs and every error nothing caught, not what the page only says", () => {
    const page = pageThat(
      [
        ["error", 'Error: <rect> attribute height: A negative value is not valid. ("-49")'],
        ["log", "Drawn"],
        ["warning", "Refused to load the script 'https://example.com/a.js'"],
        ["warning", "A font is slow"],
      ],
      ["x is not defined"],
    );
    const problems = problemsOn(page);
    page.happen();
    expect(problems).toEqual(['Error: <rect> attribute height: A negative value is not valid. ("-49")', "Refused to load the script 'https://example.com/a.js'", "x is not defined"]);
  });
});

/** A page with player pages each holding the frames `held` gives, by address, as a Playwright page reads them. */
function pageWithPlayers(held: string[][]): PlayerPages<{ selector: string; count(): Promise<number> }> {
  return {
    locator: (selector) => {
      expect(selector).toBe('iframe[src$="/player.html"]');
      return {
        count: () => Promise.resolve(held.length),
        nth: (index) => ({
          contentFrame: () => ({
            locator: (inner) => ({
              selector: `${String(index)} ${inner}`,
              count: () => Promise.resolve((held[index] ?? []).filter((src) => inner === `iframe[src^="${src.slice(0, src.indexOf("/", 8) + 1)}"]`).length),
            }),
          }),
        }),
      };
    },
  };
}

describe("providerFrame and providerFrameCount", () => {
  const YOUTUBE = "https://www.youtube-nocookie.com/";

  it("find a provider's frame in the player page at its place, by its address's start", () => {
    expect(providerFrame(pageWithPlayers([[], []]), 1, YOUTUBE).selector).toBe(`1 iframe[src^="${YOUTUBE}"]`);
  });

  it("count the provider's frames in every player page, of that address only", async () => {
    const page = pageWithPlayers([[`${YOUTUBE}embed/a`], [], ["https://player.vimeo.com/video/1"], [`${YOUTUBE}embed/b`]]);
    expect(await providerFrameCount(page, YOUTUBE)).toBe(2);
    expect(await providerFrameCount(pageWithPlayers([]), YOUTUBE)).toBe(0);
  });
});
