import { afterEach, describe, expect, it } from "vitest";
import type { ComponentError, ComponentRecovered, FileOffer, Mount, Params } from "./contract.ts";
import type { FileAnswer, FileParam, FileSource } from "./file-params.ts";
import { createPage, type PageOptions } from "./page.ts";
import type { ExpandedComponent, ExpandedParam, ExpandedRoot } from "./tree.ts";

const TABS = "https://tabs.example.org";
const file = (key: string, value: string, marks: Partial<ExpandedParam> = {}): ExpandedParam => ({ key, breakpoint: null, value, destination: "file", ...marks });
const use = (...params: ExpandedParam[]): ExpandedComponent => ({ type: "componentLeaf", name: "tab", params, fallback: [{ type: "text", value: "Wonderwall, the intro" }] });
const tree = (...children: ExpandedComponent[]): ExpandedRoot => ({ type: "root", children });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

let root = document.createElement("main");
afterEach(() => {
  root.remove();
});

/** A page whose `tab` component records the params it mounts and updates with, and what it reports. */
function page(options: PageOptions = {}) {
  root = document.body.appendChild(document.createElement("main"));
  const drawn: Params[] = [];
  const errors: ComponentError[] = [];
  const recovered: ComponentRecovered[] = [];
  let open: (param: string, how?: FileOffer) => void = () => undefined;
  const tab: Mount = (target, context) => {
    drawn.push(context.params);
    target.textContent = "drawn";
    open = context.open;
    return {
      update: (params) => {
        drawn.push(params);
      },
    };
  };
  const shown = createPage(root, {
    components: { tab },
    onError: (error) => {
      if ("component" in error) errors.push(error);
    },
    onRecovered: (event) => {
      recovered.push(event);
    },
    ...options,
  });
  return {
    shown,
    drawn,
    errors,
    recovered,
    open: (param: string, how?: unknown) => {
      open(param, how as FileOffer);
    },
  };
}

/** A source that answers from `answers` by URL, a file not there being missing, and records what it was asked. */
function source(answers: Record<string, FileAnswer>) {
  const asked: FileParam[] = [];
  const files: FileSource = (param) => {
    asked.push(param);
    return Promise.resolve(answers[param.url] ?? { unavailable: "missing" });
  };
  return { files, asked };
}

describe("a use with a file param", () => {
  it("shows its fallback until its file is there, then mounts with the file", async () => {
    const gp5 = new File(["tab"], "wonderwall.gp5");
    const { files, asked } = source({ "./songs/wonderwall.gp5": gp5 });
    const { shown, drawn } = page({ files });
    shown.render(tree(use(file("src", "./songs/wonderwall.gp5", { accept: [".gp5"] }), { key: "speed", breakpoint: null, value: 80 })));
    expect(root.textContent).toBe("Wonderwall, the intro");
    await shown.drawn();
    expect(root.textContent).toBe("drawn");
    expect(drawn).toEqual([{ src: gp5, speed: 80 }]);
    expect(asked).toEqual([{ key: "src", url: "./songs/wonderwall.gp5", destination: "file", pack: false, accept: [".gp5"], read: true }]);
  });

  it("gives a file not read its details, and a page its address", async () => {
    const details = { name: "budget.xlsx", type: "application/vnd.ms-excel", size: 12, modified: null };
    const { files, asked } = source({ "./budget.xlsx": details, [`${TABS}/timetable`]: `${TABS}/timetable` });
    const { shown, drawn } = page({ files });
    shown.render(tree(use(file("src", "./budget.xlsx", { read: false }), file("page", `${TABS}/timetable`, { destination: "url" }))));
    await shown.drawn();
    expect(drawn).toEqual([{ src: details, page: `${TABS}/timetable` }]);
    expect(asked.map((param) => [param.destination, param.read])).toEqual([
      ["file", false],
      ["url", true],
    ]);
  });

  it("asks again only when a file param's value changes, and updates with the new file", async () => {
    const intro = new File(["a"], "intro.gp5");
    const solo = new File(["b"], "solo.gp5");
    const { files, asked } = source({ "./intro.gp5": intro, "./solo.gp5": solo });
    const { shown, drawn } = page({ files });
    shown.render(tree(use(file("src", "./intro.gp5"), { key: "speed", breakpoint: null, value: 80 })));
    await shown.drawn();
    shown.render(tree(use(file("src", "./intro.gp5"), { key: "speed", breakpoint: null, value: 60 })));
    expect(drawn.at(-1)).toEqual({ src: intro, speed: 60 });
    shown.render(tree(use(file("src", "./solo.gp5"), { key: "speed", breakpoint: null, value: 60 })));
    // What it drew stays until the new file is there.
    expect(drawn.at(-1)).toEqual({ src: intro, speed: 60 });
    await settle();
    expect(drawn.at(-1)).toEqual({ src: solo, speed: 60 });
    expect(asked.map((param) => param.url)).toEqual(["./intro.gp5", "./solo.gp5"]);
  });

  it("shows its fallback with W133 when a file can't be had, and draws once a new value's can", async () => {
    const solo = new File(["b"], "solo.gp5");
    const { files } = source({ "./solo.gp5": solo, "./big.gp5": { unavailable: "too-large" } });
    const { shown, drawn, errors, recovered } = page({ files });
    shown.render(tree(use(file("src", "./big.gp5"))));
    await settle();
    expect(root.textContent).toBe("Wonderwall, the intro");
    expect(errors).toMatchObject([{ component: "tab", reason: "file", param: "src", why: "too-large" }]);
    expect(drawn).toEqual([]);
    // The same value isn't asked for again on each render.
    shown.render(tree(use(file("src", "./big.gp5"))));
    await settle();
    expect(errors).toHaveLength(1);
    shown.render(tree(use(file("src", "./solo.gp5"))));
    await settle();
    expect(root.textContent).toBe("drawn");
    expect(drawn).toEqual([{ src: solo }]);
    expect(recovered).toEqual([{ component: "tab", use: errors[0]?.use }]);
  });

  it("can't have a file without a source, and gives a page's address as written", async () => {
    const { shown, drawn, errors } = page();
    shown.render(tree(use(file("page", `${TABS}/timetable`, { destination: "url" }))));
    await shown.drawn();
    expect(drawn).toEqual([{ page: `${TABS}/timetable` }]);
    shown.render(tree(use(file("src", "./intro.gp5"))));
    await settle();
    expect(errors).toMatchObject([{ reason: "file", param: "src", why: "missing" }]);
  });

  it("can't have a file whose answer isn't one a param takes", async () => {
    const { files } = source({ "./intro.gp5": "./intro.gp5", "./notes.txt": new File(["x"], "notes.txt") });
    const { shown, errors } = page({ files });
    shown.render(tree(use(file("src", "./intro.gp5")), use(file("src", "./notes.txt", { read: false }))));
    await settle();
    expect(errors.map((error) => error.why)).toEqual(["missing", "missing"]);
  });
});

describe("a use whose file's origin the reader hasn't allowed", () => {
  it("shows its fallback with a button, and draws once the origin is allowed", async () => {
    let allowed = false;
    const gp5 = new File(["tab"], "wonderwall.gp5");
    const asked: string[] = [];
    const files: FileSource = () => Promise.resolve(allowed ? gp5 : { refused: TABS });
    const { shown, drawn, errors } = page({ files, allowOrigin: (origin) => asked.push(origin) });
    shown.render(tree(use(file("src", `${TABS}/wonderwall.gp5`))));
    await settle();
    const button = root.querySelector("button");
    expect(button?.textContent).toBe("Show files from tabs.example.org");
    expect(root.textContent).toContain("Wonderwall, the intro");
    button?.click();
    expect(asked).toEqual([TABS]);
    allowed = true;
    shown.imagesAllowed(TABS);
    await settle();
    expect(root.textContent).toBe("drawn");
    expect(drawn).toEqual([{ src: gp5 }]);
    expect(errors).toEqual([]);
  });
});

describe("open", () => {
  it("offers only a file param of the use", async () => {
    const offered: FileParam[] = [];
    const { files } = source({ "./budget.xlsx": { name: "budget.xlsx", type: "", size: 1, modified: null }, [`${TABS}/a`]: `${TABS}/a` });
    const { shown, open } = page({ files, openFile: (param) => offered.push(param) });
    shown.render(tree(use(file("src", "./budget.xlsx", { read: false }), file("page", `${TABS}/a`, { destination: "url" }), { key: "title", breakpoint: null, value: "x" })));
    await shown.drawn();
    open("src");
    open("page");
    open("title");
    open("other");
    expect(offered.map((param) => param.key)).toEqual(["src"]);
  });

  it("gives the host how the reader asked for it, and leaves it to the host for anything else", async () => {
    const offered: (FileOffer | undefined)[] = [];
    const { files } = source({ "./programme.pdf": { name: "programme.pdf", type: "application/pdf", size: 1, modified: null } });
    const { shown, open } = page({ files, openFile: (_param, how) => offered.push(how) });
    shown.render(tree(use(file("src", "./programme.pdf", { read: false }))));
    await shown.drawn();
    open("src", "save");
    open("src", "view");
    open("src");
    open("src", "print");
    expect(offered).toEqual(["save", "view", undefined, undefined]);
  });
});
