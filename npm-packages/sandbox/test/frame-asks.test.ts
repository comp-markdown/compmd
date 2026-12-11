// A frame's asks as window messages (docs/sandbox-protocol.md, *The asks*), in Chrome and WebKit: the parent takes
// only those from the frame's own window that carry the key its `hello` gave.

import { afterEach, describe, expect, it } from "vitest";
import { frameAsks } from "../src/frame-asks.ts";
import { ASK } from "../src/protocol/messages.ts";

const made: HTMLIFrameElement[] = [];
afterEach(() => {
  for (const frame of made.splice(0)) frame.remove();
});

/** A sandboxed frame, not in the page yet. */
function sandboxed(): HTMLIFrameElement {
  const frame = document.createElement("iframe");
  frame.sandbox.add("allow-scripts");
  made.push(frame);
  return frame;
}

/** A document that posts each of `posts` to its parent, then `"done"`, in order. */
const posting = (posts: unknown[]) => `<script>for (const post of ${JSON.stringify([...posts, "done"])}) parent.postMessage(post, "*");</script>`;

/** Resolves once `frame` has said `"done"`: its earlier messages have reached every listener before it. */
const doneFrom = (frame: HTMLIFrameElement) =>
  new Promise<void>((resolve) => {
    addEventListener("message", function done({ source, data }) {
      if (source !== frame.contentWindow || data !== "done") return;
      removeEventListener("message", done);
      resolve();
    });
  });

describe("a frame's asks", () => {
  it("takes the frame's own messages with its key, and drops those with another key or none", async () => {
    const frame = sandboxed();
    const asks = frameAsks(frame);
    const taken: unknown[] = [];
    asks.addEventListener("message", ({ data }) => taken.push(data));
    frame.srcdoc = posting([
      { type: ASK, key: "another key", message: { type: "expand", on: true } },
      { type: ASK, message: { type: "expand", on: true } },
      { type: "expand", on: true },
      { type: ASK, key: asks.key, message: { type: "expand", on: false } },
    ]);
    const done = doneFrom(frame);
    document.body.append(frame);
    await done;
    expect(taken).toEqual([{ type: "expand", on: false }]);
  });

  it("drops another frame's messages, even with the frame's key", async () => {
    const frame = sandboxed();
    const asks = frameAsks(frame);
    const taken: unknown[] = [];
    asks.addEventListener("message", ({ data }) => taken.push(data));
    const other = sandboxed();
    other.srcdoc = posting([{ type: ASK, key: asks.key, message: { type: "expand", on: true } }]);
    const done = doneFrom(other);
    document.body.append(frame, other);
    await done;
    expect(taken).toEqual([]);
  });

  it("takes nothing once its listener is removed", async () => {
    const frame = sandboxed();
    const asks = frameAsks(frame);
    const taken: unknown[] = [];
    const listener = ({ data }: { data: unknown }) => taken.push(data);
    asks.addEventListener("message", listener);
    asks.removeEventListener("message", listener);
    frame.srcdoc = posting([{ type: ASK, key: asks.key, message: { type: "expand", on: true } }]);
    const done = doneFrom(frame);
    document.body.append(frame);
    await done;
    expect(taken).toEqual([]);
  });

  it("gives each frame a key of its own", () => {
    expect(frameAsks(sandboxed()).key).not.toBe(frameAsks(sandboxed()).key);
  });
});
