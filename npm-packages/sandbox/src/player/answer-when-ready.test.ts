import { describe, expect, it } from "vitest";
import { answerWhenReady, type MessageTarget } from "./answer-when-ready.ts";
import { PLAYER_READY } from "./player-ready.ts";

type Listener = (event: { source: unknown; data: unknown }) => void;

/** A window whose `message` listeners a test calls itself, as the browser would. */
function parentWindow(): MessageTarget & { send(source: unknown, data: unknown): void; listening(): number } {
  const listeners = new Set<Listener>();
  return {
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
    send: (source, data) => {
      for (const listener of [...listeners]) listener({ source, data });
    },
    listening: () => listeners.size,
  };
}

/** A frame whose page records what it is sent. */
function playerFrame() {
  const sent: [unknown, string][] = [];
  const page = { postMessage: (message: unknown, origin: string) => sent.push([message, origin]) };
  return { frame: { contentWindow: page }, page, sent };
}

const MESSAGE = { url: "https://www.youtube-nocookie.com/embed/abc", allow: ["fullscreen"], title: "A talk" };

describe("the host's answer to the player page", () => {
  it("is the provider's page, sent to its frame's page once that page says it listens, and once only", () => {
    const window = parentWindow();
    const { frame, page, sent } = playerFrame();
    answerWhenReady(window, frame, MESSAGE, "https://frames.example");
    expect(sent).toEqual([]);
    window.send(page, PLAYER_READY);
    window.send(page, PLAYER_READY);
    expect(sent).toEqual([[MESSAGE, "https://frames.example"]]);
    expect(window.listening()).toBe(0);
  });

  it("is never sent for another window's word, a component's frame's or a sibling player's, nor for another message", () => {
    const window = parentWindow();
    const { frame, page, sent } = playerFrame();
    answerWhenReady(window, frame, MESSAGE, "*");
    window.send({ postMessage: () => undefined }, PLAYER_READY);
    window.send(null, PLAYER_READY);
    window.send(page, { compmd: "something else" });
    window.send(page, MESSAGE);
    expect(sent).toEqual([]);
    expect(window.listening(), "still waiting for its own page's word").toBe(1);
  });

  it("is never sent before its frame has a page, even for a word from no window", () => {
    const window = parentWindow();
    const sent: unknown[] = [];
    answerWhenReady(window, { contentWindow: null }, MESSAGE, "*");
    window.send(null, PLAYER_READY);
    expect(sent).toEqual([]);
    expect(window.listening()).toBe(1);
  });
});