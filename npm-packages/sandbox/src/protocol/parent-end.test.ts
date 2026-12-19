// The parent's end of the protocol (docs/sandbox-protocol.md), `connectChild`, each rule a test: what it sends its
// frame, and what it passes on or drops of what the frame sends.

import { afterEach, describe, expect, it, vi } from "vitest";
import { chart, settle, types } from "./channels.testing.ts";
import { boundInputs, connectChild, failureText, LOAD_MS, SANDBOX_VERSION, type Port } from "./index.ts";
import { MAX_SIZE } from "./parent-end.ts";

/** A parent's port, and the frame's end of it, which records every message the parent sends, with its ports. */
function parentChannel() {
  const { port1: parent, port2: frame } = new MessageChannel();
  const got: unknown[] = [];
  const ports: number[] = [];
  frame.addEventListener("message", ({ data, ports: sent }) => {
    got.push(data);
    ports.push(sent.length);
  });
  frame.start();
  return { parent: parent as Port, frame, got, ports };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("the parent's end (connectChild)", () => {
  it("sends nothing before the frame is ready, then its level first and what was sent meanwhile, in order", async () => {
    const { parent, frame, got } = parentChannel();
    const child = connectChild(parent, { level: "permissive", policy: "connect-src https://tiles.example.com", binds: () => false });
    child.code([]);
    child.part({ node: chart, inputs: {} });
    child.styles(["/docs.css"]);
    child.scheme("dark");
    child.send({ type: "theme", tokens: {} });
    await settle();
    expect(got).toEqual([]);
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    expect(types(got)).toEqual(["level", "code", "part", "styles", "scheme", "theme"]);
    expect(got[0]).toEqual({ type: "level", level: "permissive", policy: "connect-src https://tiles.example.com" });
  });

  it("sends the box's type in the scheme's message when it is given, and the scheme alone otherwise", async () => {
    const { parent, frame, got } = parentChannel();
    const child = connectChild(parent, { level: "strict", binds: () => false });
    const style = { family: "serif", size: 16, weight: "400", style: "normal", color: "rgb(240, 240, 240)", lineHeight: "24px", letterSpacing: "normal" };
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    child.scheme("dark", style);
    child.scheme("light");
    await settle();
    expect(got.slice(1)).toEqual([
      { type: "scheme", scheme: "dark", style },
      { type: "scheme", scheme: "light" },
    ]);
  });

  it("sends at once once the frame is ready", async () => {
    const { parent, frame, got } = parentChannel();
    const child = connectChild(parent, { level: "strict", binds: () => false });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    child.code([]);
    await settle();
    expect(types(got)).toEqual(["level", "code"]);
  });

  it("tells the frame its box changed, as `box` with its width, and counts it: the frame settles after its answer", async () => {
    const { parent, frame, got } = parentChannel();
    const child = connectChild(parent, { level: "strict", binds: () => false });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    child.box(464);
    await settle();
    expect(got.slice(1)).toEqual([{ type: "box", width: 464 }]);
    let settled = false;
    void child.settled().then(() => (settled = true));
    await settle();
    expect(settled).toBe(false);
    frame.postMessage({ type: "settled", seen: 1 });
    await settle();
    expect(settled).toBe(true);
  });

  it("counts the frame settled only after everything it sent, render's messages too, and when it is closed", async () => {
    const { parent, frame } = parentChannel();
    const child = connectChild(parent, { level: "strict", binds: () => false });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    child.code([]);
    child.part({ node: chart, inputs: {} });
    child.counting(parent).postMessage({ type: "render", tree: { type: "root", children: [] } });
    let settled = false;
    void child.settled().then(() => (settled = true));
    // A report for the first two, older than the render.
    frame.postMessage({ type: "settled", seen: 2 });
    await settle();
    expect(settled).toBe(false);
    frame.postMessage({ type: "settled", seen: 3 });
    await settle();
    expect(settled).toBe(true);
    child.part({ node: chart, inputs: {} });
    const closing = child.settled();
    child.close();
    await expect(closing).resolves.toBeUndefined();
  });

  it("gives its level once, however often the frame says it is ready", async () => {
    const { parent, frame, got } = parentChannel();
    connectChild(parent, { level: "strict", binds: () => false });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    expect(types(got)).toEqual(["level"]);
  });

  it("gives with its level where the host serves the packs' files, which the frame hears", async () => {
    const { parent, frame, got } = parentChannel();
    connectChild(parent, { level: "strict", schemes: ["app"], packs: "/compmd/packs/", binds: () => false });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    expect(got[0]).toEqual({ type: "level", level: "strict", schemes: ["app"], packs: "/compmd/packs/" });
  });

  it("gives a frame of another version nothing, and says it failed", async () => {
    const { parent, frame, got } = parentChannel();
    const child = connectChild(parent, { level: "strict", binds: () => true });
    const failed: unknown[] = [];
    child.on("failed", (failure) => failed.push(failure));
    child.code([]);
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION + 1 });
    await settle();
    child.code([]);
    await settle();
    expect(got).toEqual([]);
    expect(failed).toEqual([{ reason: "version", version: SANDBOX_VERSION + 1 }]);
  });

  it("passes on a `set` of an input one of the frame's uses binds", async () => {
    const { parent, frame } = parentChannel();
    const bound = boundInputs([chart]);
    const child = connectChild(parent, { level: "strict", binds: (input) => bound.has(input) });
    const sets: unknown[] = [];
    child.on("set", (event) => sets.push(event));
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "set", input: "region", value: "us" });
    await settle();
    expect(sets).toEqual([{ input: "region", value: "us" }]);
  });

  it("drops a `set` of an input no use binds: strict code may have written it", async () => {
    const { parent, frame } = parentChannel();
    const bound = boundInputs([chart]);
    const child = connectChild(parent, { level: "strict", binds: (input) => bound.has(input) });
    const sets: unknown[] = [];
    const refused: unknown[] = [];
    child.on("set", (event) => sets.push(event));
    child.on("refused", (event) => refused.push(event));
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "set", input: "secret", value: "x" });
    await settle();
    expect(sets).toEqual([]);
    expect(refused).toEqual([{ input: "secret" }]);
  });

  it("drops what the frame sends before it is ready", async () => {
    const { parent, frame } = parentChannel();
    const child = connectChild(parent, { level: "strict", binds: () => true });
    const sets: unknown[] = [];
    child.on("set", (event) => sets.push(event));
    frame.postMessage({ type: "set", input: "region", value: "eu" });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    expect(sets).toEqual([]);
  });

  it("passes on the frame's errors, links, loads, renders and size", async () => {
    const { parent, frame } = parentChannel();
    const child = connectChild(parent, { level: "strict", binds: () => false });
    const events: unknown[] = [];
    for (const type of ["error", "link", "loaded", "rendered", "size"] as const) child.on(type, (event) => events.push([type, event]));
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "error", reason: "threw", component: "chart", message: "boom" });
    frame.postMessage({ type: "link", url: "https://example.com" });
    frame.postMessage({ type: "loaded" });
    frame.postMessage({ type: "rendered", ms: 2 });
    frame.postMessage({ type: "size", width: 10, height: 20 });
    frame.postMessage({ type: "compiled", name: "x", code: "" });
    await settle();
    expect(events).toEqual([
      ["error", { reason: "threw", component: "chart", message: "boom" }],
      ["link", { url: "https://example.com" }],
      ["loaded", {}],
      ["rendered", { ms: 2 }],
      ["size", { width: 10, height: 20 }],
    ]);
  });

  it("passes on what the frame's component threw later, as text of at most 2,000 characters, and nothing that isn't text", async () => {
    const { parent, frame } = parentChannel();
    const child = connectChild(parent, { level: "strict", binds: () => false });
    const events: unknown[] = [];
    child.on("uncaught", (event) => events.push(event));
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "uncaught", message: "boom later" });
    frame.postMessage({ type: "uncaught", message: "x".repeat(2500) });
    frame.postMessage({ type: "uncaught", message: { toString: "boom" } });
    frame.postMessage({ type: "uncaught", component: "map", message: "not mine" });
    await settle();
    expect(events).toEqual([{ message: "boom later" }, { message: `${"x".repeat(2000)}…` }, { message: "not mine" }]);
  });

  it("drops what strict code may have written that isn't the protocol's: a `link` no page may follow, a malformed error, a size or time that isn't a number (S17, S28)", async () => {
    const { parent, frame } = parentChannel();
    const child = connectChild(parent, { level: "strict", binds: () => false, schemes: ["app"] });
    const events: unknown[] = [];
    for (const type of ["error", "link", "rendered", "size", "refused"] as const) child.on(type, (event) => events.push([type, event]));
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "link", url: "javascript:alert(1)" });
    frame.postMessage({ type: "link", url: { toString: "https://example.com" } });
    frame.postMessage({ type: "link", url: "app:notes/1" });
    frame.postMessage({ type: "error", reason: "stolen", component: "chart", message: "boom" });
    frame.postMessage({ type: "error", reason: "threw", component: 7, message: "boom" });
    frame.postMessage({ type: "rendered", ms: "soon" });
    frame.postMessage({ type: "size", width: Number.NaN, height: 20 });
    frame.postMessage({ type: "size", width: -5, height: 1e12 });
    frame.postMessage({ type: "set", input: { name: "region" }, value: "eu" });
    await settle();
    expect(events).toEqual([
      ["link", { url: "app:notes/1" }],
      ["size", { width: 0, height: MAX_SIZE }],
      ["refused", { input: "[object Object]" }],
    ]);
  });

  it("gives `host` to a permissive frame, after its level, with the port", async () => {
    const { parent, frame, got, ports } = parentChannel();
    connectChild(parent, { level: "permissive", binds: () => false, host: new MessageChannel().port1 });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    expect(got).toEqual([{ type: "level", level: "permissive" }, { type: "host" }]);
    expect(ports).toEqual([0, 1]);
  });

  it("refuses to give `host` to a strict frame", () => {
    expect(() => connectChild(new MessageChannel().port1, { level: "strict", binds: () => false, host: new MessageChannel().port1 })).toThrow("only a permissive frame is given host");
  });

  it("stops a frame that stops answering its pings, and keeps one that answers", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    const { port1: parent, port2: frame } = new MessageChannel();
    let answering = true;
    frame.addEventListener("message", ({ data }) => {
      const message = data as { type: string; n: number };
      if (message.type === "ping" && answering) frame.postMessage({ type: "pong", n: message.n });
    });
    frame.start();
    const child = connectChild(parent, { level: "strict", binds: () => false, ping: { every: 1000, timeout: 3000 } });
    const failed: unknown[] = [];
    child.on("failed", (failure) => failed.push(failure));
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    const seconds = async (count: number) => {
      for (let second = 0; second < count; second += 1) {
        vi.advanceTimersByTime(1000);
        await settle();
      }
    };
    await seconds(5);
    expect(failed).toEqual([]);
    answering = false;
    await seconds(5);
    expect(failed).toEqual([{ reason: "hung" }]);
  });

  it("stops a hung frame whatever its code answers for it: a `pong` of a ping never sent keeps nothing alive", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    const { port1: parent, port2: frame } = new MessageChannel();
    frame.start();
    const child = connectChild(parent, { level: "strict", binds: () => false, ping: { every: 1000, timeout: 3000 } });
    const failed: unknown[] = [];
    child.on("failed", (failure) => failed.push(failure));
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    // Strict code answers once, for every ping to come, and never again.
    frame.postMessage({ type: "pong", n: Infinity });
    for (let second = 0; second < 5; second += 1) {
      vi.advanceTimersByTime(1000);
      await settle();
    }
    expect(failed).toEqual([{ reason: "hung" }]);
  });

  it("doesn't count the time its own thread was busy against a frame: the frame may share the thread, and couldn't answer either", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    const { port1: parent, port2: frame } = new MessageChannel();
    let answering = true;
    frame.addEventListener("message", ({ data }) => {
      const message = data as { type: string; n: number };
      if (message.type === "ping" && answering) frame.postMessage({ type: "pong", n: message.n });
    });
    frame.start();
    const child = connectChild(parent, { level: "strict", binds: () => false, ping: { every: 1000, timeout: 3000 } });
    const failed: unknown[] = [];
    child.on("failed", (failure) => failed.push(failure));
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    const tick = async () => {
      vi.advanceTimersByTime(1000);
      await settle();
    };
    await tick();
    // A ping goes unanswered while the thread is busy for ten seconds, by the clock: no ping is sent meanwhile.
    answering = false;
    await tick();
    vi.setSystemTime(Date.now() + 10_000);
    await tick();
    expect(failed, "one more ping unanswered, not ten seconds").toEqual([]);
    answering = true;
    await tick();
    await tick();
    expect(failed).toEqual([]);
  });

  it("stops a frame that never says it is ready, since its runtime didn't load, and keeps one that does", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
    const silent = parentChannel();
    const never = connectChild(silent.parent, { level: "strict", binds: () => false, ping: { every: 1000, timeout: 3000 } });
    const failed: unknown[] = [];
    never.on("failed", (failure) => failed.push(failure));
    let settledAll = false;
    void never.settled().then(() => (settledAll = true));
    // At least LOAD_MS, though the frame's timeout for answering is shorter.
    vi.advanceTimersByTime(LOAD_MS - 1);
    await settle();
    expect(failed).toEqual([]);
    vi.advanceTimersByTime(1);
    await settle();
    expect(failed, "once").toEqual([{ reason: "unloaded" }]);
    expect(settledAll, "a frame that never loaded holds nothing up").toBe(true);

    const loaded = parentChannel();
    const ready = connectChild(loaded.parent, { level: "strict", binds: () => false, ping: { every: 1000, timeout: 3000 } });
    const none: unknown[] = [];
    ready.on("failed", (failure) => none.push(failure));
    loaded.frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    loaded.frame.addEventListener("message", ({ data }) => {
      const message = data as { type: string; n: number };
      if (message.type === "ping") loaded.frame.postMessage({ type: "pong", n: message.n });
    });
    for (let second = 0; second < 5; second += 1) {
      vi.advanceTimersByTime(1000);
      await settle();
    }
    expect(none).toEqual([]);
  });

  it("words each way a frame fails for the error its use shows", () => {
    const url = "app://localhost/frames/strict.html";
    expect(failureText({ reason: "hung" }, url)).toBe("stopped answering");
    expect(failureText({ reason: "version", version: 2 }, url)).toBe("is of protocol version 2");
    expect(failureText({ reason: "unloaded" }, url)).toContain(`didn't load its runtime from ${url}`);
  });

  it("pings no frame it wasn't asked to", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    const { parent, frame, got } = parentChannel();
    connectChild(parent, { level: "strict", binds: () => false });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    vi.advanceTimersByTime(10_000);
    await settle();
    expect(types(got)).toEqual(["level"]);
  });

  it("takes a frame's report only while it asks for one (docs/devtools.md, O7)", async () => {
    const { parent, frame, got } = parentChannel();
    const child = connectChild(parent, { level: "strict", binds: () => false });
    const reports: unknown[] = [];
    child.on("observed", ({ events }) => reports.push(events));
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    const report = { type: "observed", events: [{ type: "dropped", frame: "", count: 1, at: 1 }] };
    frame.postMessage(report);
    await settle();
    expect(reports).toEqual([]);
    child.observe(true);
    child.observe(true);
    frame.postMessage(report);
    frame.postMessage({ type: "observed", events: "not a list" });
    await settle();
    expect(reports).toEqual([report.events]);
    child.observe(false);
    frame.postMessage(report);
    await settle();
    expect(reports).toHaveLength(1);
    expect(types(got)).toEqual(["level", "observe", "observe"]);
  });

  it("takes at most 2,000 events of one report", async () => {
    const { parent, frame } = parentChannel();
    const child = connectChild(parent, { level: "strict", binds: () => false });
    const reports: unknown[][] = [];
    child.on("observed", ({ events }) => reports.push(events));
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    child.observe(true);
    frame.postMessage({ type: "observed", events: Array.from({ length: 2500 }, () => ({})) });
    await settle();
    expect(reports[0]).toHaveLength(2000);
  });

  it("sends and passes on nothing once closed", async () => {
    const { parent, frame, got } = parentChannel();
    const child = connectChild(parent, { level: "strict", binds: () => true });
    const sets: unknown[] = [];
    child.on("set", (event) => sets.push(event));
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    await settle();
    child.close();
    child.code([]);
    frame.postMessage({ type: "set", input: "region", value: "eu" });
    await settle();
    expect(types(got)).toEqual(["level"]);
    expect(sets).toEqual([]);
  });

  it("answers a frame's `image` with the file `image` gives, or none: without it, or when it fails", async () => {
    const { parent, frame, got } = parentChannel();
    const file = new Blob(["x"], { type: "image/png" });
    const image = (url: string) => (url === "./logo.png" ? Promise.resolve(file) : url === "./broken.png" ? Promise.reject(new Error("offline")) : Promise.resolve(undefined));
    connectChild(parent, { level: "strict", binds: () => false, image });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "image", url: "./logo.png" });
    frame.postMessage({ type: "image", url: "./broken.png" });
    frame.postMessage({ type: "image", url: "https://tracker.example.com/" });
    await settle();
    const answers = got.slice(1) as { type: string; url: string; image?: Blob }[];
    expect(answers.map(({ type, url, image: answered }) => ({ type, url, image: answered?.type }))).toEqual([
      { type: "fetched", url: "./logo.png", image: "image/png" },
      { type: "fetched", url: "./broken.png", image: undefined },
      { type: "fetched", url: "https://tracker.example.com/", image: undefined },
    ]);
    const { parent: alone, frame: asking, got: none } = parentChannel();
    connectChild(alone, { level: "strict", binds: () => false });
    asking.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    asking.postMessage({ type: "image", url: "./logo.png" });
    await settle();
    expect(none.slice(1)).toEqual([{ type: "fetched", url: "./logo.png" }]);
  });

  it("answers a frame's `highlight` with the tokens `highlight` gives, by its id, or none: without it, when it fails, or for a forged request", async () => {
    const { parent, frame, got } = parentChannel();
    const lines = [[{ text: "let a" }]];
    const highlight = (code: string) => (code === "let a" ? Promise.resolve(lines) : code === "boom" ? Promise.reject(new Error("no grammar")) : Promise.resolve(undefined));
    connectChild(parent, { level: "strict", binds: () => false, highlight, ping: { every: 60_000, timeout: 3000 } });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "highlight", id: 1, code: "let a", language: "ts" });
    frame.postMessage({ type: "highlight", id: 2, code: "boom", language: "ts" });
    frame.postMessage({ type: "highlight", id: 3, code: "x", language: "cobol" });
    frame.postMessage({ type: "highlight", id: "4", code: "let a", language: "ts" });
    await settle();
    // The level says how long the frame may wait for its answers.
    expect(got[0]).toEqual({ type: "level", level: "strict", timeout: 3000 });
    expect(got.slice(1)).toEqual([
      { type: "highlighted", id: 1, lines },
      { type: "highlighted", id: 2 },
      { type: "highlighted", id: 3 },
    ]);
    const { parent: alone, frame: asking, got: none } = parentChannel();
    connectChild(alone, { level: "strict", binds: () => false });
    asking.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    asking.postMessage({ type: "highlight", id: 1, code: "let a", language: "ts" });
    await settle();
    expect(none.slice(1)).toEqual([{ type: "highlighted", id: 1 }]);
  });

  const MINUTES = { key: "src", url: "./minutes.pdf", destination: "file", pack: false, read: false } as const;

  it("answers a frame's `file` with what `file` gives, by its id; can't have it without `file` or when it fails; and drops a malformed request", async () => {
    const { parent, frame, got } = parentChannel();
    const details = { name: "minutes.pdf", type: "application/pdf", size: 2048, modified: null };
    const file = ({ url }: { url: string }) => (url === "./minutes.pdf" ? Promise.resolve(details) : Promise.reject(new Error("offline")));
    connectChild(parent, { level: "strict", binds: () => false, file });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "file", id: 1, param: MINUTES });
    frame.postMessage({ type: "file", id: 2, param: { ...MINUTES, url: "./broken.pdf" } });
    frame.postMessage({ type: "file", id: 3, param: { ...MINUTES, destination: "image" } });
    frame.postMessage({ type: "file", id: "4", param: MINUTES });
    await settle();
    expect(got.slice(1)).toEqual([
      { type: "file-given", id: 1, answer: details },
      { type: "file-given", id: 2, answer: { unavailable: "missing" } },
    ]);
    const { parent: alone, frame: asking, got: none } = parentChannel();
    connectChild(alone, { level: "strict", binds: () => false });
    asking.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    asking.postMessage({ type: "file", id: 1, param: MINUTES });
    await settle();
    expect(none.slice(1)).toEqual([{ type: "file-given", id: 1, answer: { unavailable: "missing" } }]);
  });

  it("passes on a frame's `open` of a file param, and drops one that isn't", async () => {
    const { parent, frame } = parentChannel();
    const opened: unknown[] = [];
    connectChild(parent, { level: "strict", binds: () => false, open: (param) => opened.push(param) });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "open", param: MINUTES });
    frame.postMessage({ type: "open", param: "./minutes.pdf" });
    await settle();
    expect(opened).toEqual([MINUTES]);
  });

  it("passes on how the reader asked for the file, and leaves anything else to the host", async () => {
    const { parent, frame } = parentChannel();
    const asked: unknown[] = [];
    connectChild(parent, { level: "strict", binds: () => false, open: (_param, how) => asked.push(how) });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    for (const how of ["save", "view", "print", undefined]) frame.postMessage({ type: "open", param: MINUTES, how });
    await settle();
    expect(asked).toEqual(["save", "view", undefined, undefined]);
  });

  it("passes on a frame's `expand` as a boolean, and tells the frame its box's answer (spec §7.4)", async () => {
    const { parent, frame, got } = parentChannel();
    const asked: boolean[] = [];
    const child = connectChild(parent, { level: "strict", binds: () => false, expand: (on) => asked.push(on) });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "expand", on: true });
    frame.postMessage({ type: "expand", on: 1 });
    child.expanded(true);
    await settle();
    expect(asked).toEqual([true, false]);
    expect(got.at(-1)).toEqual({ type: "expanded", on: true });
  });

  it("passes on a frame's ask for a page only as an address with feature names (spec §7.4, `frame`)", async () => {
    const { parent, frame } = parentChannel();
    const asked: [string, readonly string[]][] = [];
    connectChild(parent, { level: "permissive", binds: () => false, frame: (url, allow) => asked.push([url, allow]) });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "frame", url: "https://player.example.com/embed/1", allow: ["fullscreen"] });
    frame.postMessage({ type: "frame", url: "https://player.example.com/embed/2" });
    frame.postMessage({ type: "frame", url: 7 });
    frame.postMessage({ type: "frame", url: "https://player.example.com/embed/3", allow: "fullscreen" });
    frame.postMessage({ type: "frame", url: "https://player.example.com/embed/4", allow: [1] });
    await settle();
    expect(asked).toEqual([
      ["https://player.example.com/embed/1", ["fullscreen"]],
      ["https://player.example.com/embed/2", []],
    ]);
  });

  it("drops a frame's ask for a page when it frames none", async () => {
    const { parent, frame } = parentChannel();
    connectChild(parent, { level: "strict", binds: () => false });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "frame", url: "https://player.example.com/embed/1" });
    await expect(settle()).resolves.toBeUndefined();
  });

  const PLAN = { key: "src", url: "./garden-plan.excalidraw", destination: "file", pack: false, read: true, write: true, accept: [".excalidraw"] };

  it("passes on a frame's `acted`, and its saves of the protocol's shape, answering each with `saved`", async () => {
    const { parent, frame, got } = parentChannel();
    const acts: string[] = [];
    const saves: unknown[] = [];
    connectChild(parent, {
      level: "strict",
      binds: () => false,
      acted: () => acts.push("acted"),
      save: (component, param, contents) => {
        saves.push([component, param.key, contents.size]);
        return contents.size > 2 ? Promise.reject(new Error("excalidraw: the save to src is refused: the use is in view mode")) : Promise.resolve();
      },
    });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "acted" });
    frame.postMessage({ type: "save", id: 1, component: "excalidraw", param: PLAN, contents: new Blob(["{}"]) });
    frame.postMessage({ type: "save", id: 2, component: "excalidraw", param: PLAN, contents: new Blob(["{ }"]) });
    frame.postMessage({ type: "save", id: 3, component: "excalidraw", param: PLAN, contents: "{}" });
    frame.postMessage({ type: "save", id: 4, component: "excalidraw", param: { ...PLAN, write: "yes" }, contents: new Blob([]) });
    frame.postMessage({ type: "save", id: "5", component: "excalidraw", param: PLAN, contents: new Blob([]) });
    await settle();
    await settle();
    expect(acts).toEqual(["acted"]);
    expect(saves).toEqual([
      ["excalidraw", "src", 2],
      ["excalidraw", "src", 3],
    ]);
    expect(got.slice(1)).toEqual([
      { type: "saved", id: 1 },
      { type: "saved", id: 2, refused: "excalidraw: the save to src is refused: the use is in view mode" },
    ]);
  });

  it("refuses every save when it writes none, and sends the frame its modes", async () => {
    const { parent, frame, got } = parentChannel();
    const child = connectChild(parent, { level: "strict", binds: () => false });
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "save", id: 1, component: "excalidraw", param: PLAN, contents: new Blob([]) });
    child.mode({ reason: "read-only" });
    await settle();
    await settle();
    expect(got.slice(1)).toEqual([
      { type: "mode", reason: "read-only" },
      { type: "saved", id: 1, refused: "excalidraw: the save to src is refused: the host writes no state files" },
    ]);
  });

  it("given `asks`, takes the frame's asks only there, after its `ready` and until it is closed", async () => {
    const { parent, frame } = parentChannel();
    const { port1: asks, port2: frameAsks } = new MessageChannel();
    const asked: unknown[] = [];
    const child = connectChild(parent, {
      level: "permissive",
      binds: () => false,
      asks,
      open: (param) => asked.push(["open", param]),
      expand: (on) => asked.push(["expand", on]),
      frame: (url) => asked.push(["frame", url]),
    });
    asks.start();
    frameAsks.postMessage({ type: "expand", on: true });
    await settle();
    frame.postMessage({ type: "ready", sandbox: SANDBOX_VERSION });
    frame.postMessage({ type: "expand", on: true });
    frame.postMessage({ type: "open", param: MINUTES });
    frame.postMessage({ type: "frame", url: "https://player.example.com/embed/1" });
    await settle();
    frameAsks.postMessage({ type: "open", param: MINUTES });
    frameAsks.postMessage({ type: "expand", on: false });
    frameAsks.postMessage({ type: "frame", url: "https://player.example.com/embed/2" });
    frameAsks.postMessage({ type: "set", input: "region", value: "eu" });
    await settle();
    child.close();
    frameAsks.postMessage({ type: "expand", on: true });
    await settle();
    expect(asked).toEqual([
      ["open", MINUTES],
      ["expand", false],
      ["frame", "https://player.example.com/embed/2"],
    ]);
  });
});
