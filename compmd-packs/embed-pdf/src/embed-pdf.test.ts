// The component in happy-dom, with pdf.js stood in for (happy-dom has no canvas to draw on) and the preview's scrolling
// too: what is tested here is the component's own. The card's head and details, the preview's first pages, drawn as
// they come into view, the note for the rest, Expand, Open and Download asking the host as the reader asked, and a file
// pdf.js can't read. The browser tests draw real pages with pdf.js, in the strict sandbox.
import { SETTLED, type MountContext, type MountedDrawing } from "@compmd/pack/component";
import { mountForTest } from "@compmd/pack/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const drawn: number[] = [];
const pdf = { numPages: 2, getPage: vi.fn() };
const loading = { promise: Promise.resolve(pdf), destroy: vi.fn(() => Promise.resolve()) };

vi.mock("pdfjs-dist", () => ({ getDocument: vi.fn(() => loading) }));
vi.mock("pdfjs-dist/build/pdf.worker.min.mjs", () => ({ WorkerMessageHandler: {} }));

const { default: component, CLASSES, detailsOf, moreText, PREVIEW_HEIGHT, PREVIEW_PAGES, sizeText } = await import("./embed-pdf.ts");

pdf.getPage.mockImplementation((number: number) =>
  Promise.resolve({
    getViewport: ({ scale }: { scale: number }) => ({ width: 595 * scale, height: 842 * scale }),
    render: () => {
      drawn.push(number);
      return { promise: Promise.resolve() };
    },
  }),
);

/** The pages the stood-in observer has been asked to watch, which a test brings into view. */
let watched: Element[] = [];
let seen: (entries: { target: Element; isIntersecting: boolean }[]) => void = () => undefined;

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: typeof seen) {
        seen = callback;
      }
      observe(element: Element) {
        watched.push(element);
      }
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  drawn.length = 0;
  watched = [];
  pdf.numPages = 2;
  vi.unstubAllGlobals();
});

const programme = new File(["%PDF-1.4"], "programme.pdf", { type: "application/pdf" });

/**
 * The component showing the programme, mounted with a context of the test's own, which records `open` and `expand`;
 * `expandOver` tells it the box went over the window, or back, as the renderer does.
 */
async function card(fallback = "The regatta's programme", expandable = true) {
  const target = document.body.appendChild(document.createElement("div"));
  const opened: [string, string | undefined][] = [];
  const expansions: boolean[] = [];
  const context = {
    params: { src: programme },
    fallback: { text: fallback, element: document.createElement("span") },
    scheme: "light",
    lang: "en",
    fail: () => undefined,
    busy: () => undefined,
    open: (param: string, how?: string) => opened.push([param, how]),
    ...(expandable ? { expand: (on: boolean) => expansions.push(on), expanded: false } : {}),
  } as unknown as MountContext;
  const mounted = component(target, context) as MountedDrawing;
  await mounted[SETTLED]();
  const buttons = (name: string) => Array.from(target.querySelectorAll("button")).find((button) => button.getAttribute("aria-label")?.startsWith(name));
  const expandOver = (on: boolean) => {
    context.expanded = on;
    mounted.update?.(context.params, {});
  };
  return { target, opened, expansions, expandOver, buttons, mounted };
}

describe("sizeText, detailsOf and moreText", () => {
  it("writes the size in the largest unit, the pages counted, and the note for the rest", () => {
    expect([sizeText(512, "en"), sizeText(1_500, "en"), sizeText(2_400_000, "de")]).toEqual(["512 bytes", "1.5 kB", "2,4 MB"]);
    expect(detailsOf(programme, 2, "en")).toBe("programme.pdf · PDF · 2 pages · 8 bytes");
    expect(detailsOf(programme, 1, "en")).toBe("programme.pdf · PDF · 1 page · 8 bytes");
    expect([moreText(1), moreText(7)]).toEqual(["1 more page: open the PDF to see it", "7 more pages: open the PDF to see them"]);
  });
});

describe("embed-pdf", () => {
  it("shows what the PDF is, its details, and its first page drawn in the preview", async () => {
    const { target } = await card();
    expect(target.querySelector(`.${CLASSES.name}`)?.textContent).toBe("The regatta's programme");
    expect(target.querySelector(`.${CLASSES.details}`)?.textContent).toBe("programme.pdf · PDF · 2 pages · 8 bytes");
    expect(target.querySelector<HTMLElement>(`.${CLASSES.preview}`)?.style.height).toBe(`${String(PREVIEW_HEIGHT)}px`);
    const pages = target.querySelectorAll(`.${CLASSES.page}`);
    expect(Array.from(pages, (page) => page.getAttribute("aria-label"))).toEqual(["The regatta's programme, page 1 of 2", "The regatta's programme, page 2 of 2"]);
    expect(drawn).toEqual([1]);
  });

  it("titles the card with the file's name when the fallback has no text", async () => {
    const { target } = await card("");
    expect(target.querySelector(`.${CLASSES.name}`)?.textContent).toBe("programme.pdf");
  });

  it("draws a later page once it comes into view, and only once", async () => {
    await card();
    expect(watched).toHaveLength(1);
    const page = watched[0] as Element;
    seen([{ target: page, isIntersecting: false }]);
    expect(drawn).toEqual([1]);
    seen([{ target: page, isIntersecting: true }]);
    seen([{ target: page, isIntersecting: true }]);
    await vi.waitFor(() => { expect(drawn).toEqual([1, 2]); });
  });

  it("previews the first pages of a long PDF, with a note for the rest", async () => {
    pdf.numPages = 12;
    const { target } = await card();
    expect(target.querySelectorAll(`.${CLASSES.page}`)).toHaveLength(PREVIEW_PAGES);
    expect(target.querySelector(`.${CLASSES.more}`)?.textContent).toBe("7 more pages: open the PDF to see them");
  });

  it("has no note when the preview shows every page", async () => {
    const { target } = await card();
    expect(target.querySelector(`.${CLASSES.more}`)).toBeNull();
  });

  it("asks for the card over the window on Expand, fills the window with the preview there, and asks it back", async () => {
    const { target, buttons, expansions, expandOver } = await card();
    const card_ = target.querySelector<HTMLElement>(`.${CLASSES.card}`);
    const preview = target.querySelector<HTMLElement>(`.${CLASSES.preview}`);
    buttons("Expand")?.click();
    expandOver(true);
    expect([card_?.style.position, card_?.style.inset, preview?.style.height, preview?.style.flex]).toEqual(["fixed", "0", "auto", "1 1 auto"]);
    expect(buttons("Collapse")?.getAttribute("aria-expanded")).toBe("true");
    buttons("Collapse")?.click();
    expandOver(false);
    expect([card_?.style.position, preview?.style.height]).toEqual(["", `${String(PREVIEW_HEIGHT)}px`]);
    expect(buttons("Expand")?.getAttribute("aria-expanded")).toBe("false");
    expect(expansions).toEqual([true, false]);
    // The card stays as it was drawn: the reader's focus and scroll stay with it.
    expect(target.querySelector(`.${CLASSES.card}`)).toBe(card_);
  });

  it("draws a page again, sharper, when it shows wider over the window than it was drawn", async () => {
    const { target, expandOver } = await card();
    const first = target.querySelector<HTMLElement>(`.${CLASSES.page}`);
    Object.defineProperty(first, "clientWidth", { value: 4000 });
    expandOver(true);
    await vi.waitFor(() => { expect(drawn).toEqual([1, 1]); });
  });

  it("has no Expand where the renderer can't show the card over the window", async () => {
    const { buttons } = await card("The regatta's programme", false);
    expect(buttons("Expand")).toBeUndefined();
  });

  it("has icon buttons, each named for a screen reader and on hover", async () => {
    const { target } = await card();
    const named = Array.from(target.querySelectorAll("button"), (button) => [button.getAttribute("aria-label"), button.title, button.textContent, button.querySelector("svg") !== null]);
    expect(named).toEqual([
      ["Expand the preview", "Expand the preview", "", true],
      ["Open programme.pdf", "Open programme.pdf", "", true],
      ["Download programme.pdf", "Download programme.pdf", "", true],
    ]);
  });

  it("asks the host to show the PDF in the browser's viewer on Open, and to save it on Download", async () => {
    const { opened, buttons } = await card();
    buttons("Open")?.click();
    buttons("Download")?.click();
    expect(opened).toEqual([
      ["src", "view"],
      ["src", "save"],
    ]);
  });

  it("fails on a file pdf.js can't read, naming it, and shows the fallback", async () => {
    const unreadable = Promise.reject(new Error("Invalid PDF structure"));
    unreadable.catch(() => undefined);
    const { getDocument } = await import("pdfjs-dist");
    vi.mocked(getDocument).mockReturnValueOnce({ ...loading, promise: unreadable } as unknown as ReturnType<typeof getDocument>);
    const shown = mountForTest(component, { params: { src: programme }, fallback: "The regatta's programme" });
    await shown.settled();
    expect(shown.failures).toEqual(["programme.pdf isn't a PDF pdf.js can read"]);
    expect(shown.target.textContent).toBe("The regatta's programme");
    shown.destroy();
  });

  it("stops pdf.js when the drawing goes", async () => {
    const { mounted } = await card();
    mounted.destroy?.();
    expect(loading.destroy).toHaveBeenCalled();
  });
});
