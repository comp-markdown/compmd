// The component in happy-dom, with pdf.js stood in for: happy-dom has no canvas to draw on. What is tested here is the
// component's own: the page it opens at, Previous and Next, the page's number, a one-page PDF without the bar, and a
// file pdf.js can't read. The browser tests draw real pages with pdf.js, in the strict sandbox.
import { mountForTest } from "@compmd/pack/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

const drawn: number[] = [];
const pdf = { numPages: 3, getPage: vi.fn() };
const loading = { promise: Promise.resolve(pdf), destroy: vi.fn(async () => {}) };

vi.mock("pdfjs-dist", () => ({ getDocument: vi.fn(() => loading), RenderingCancelledException: class extends Error {} }));
vi.mock("pdfjs-dist/build/pdf.worker.min.mjs", () => ({ WorkerMessageHandler: {} }));

const { default: component, CLASSES, countText, pageIn } = await import("./embed-pdf.ts");

pdf.getPage.mockImplementation((number: number) => Promise.resolve({
  getViewport: ({ scale }: { scale: number }) => ({ width: 595 * scale, height: 420 * scale }),
  render: () => {
    drawn.push(number);
    return { promise: Promise.resolve(), cancel: () => {} };
  },
}));

const programme = new File(["%PDF-1.4"], "programme.pdf", { type: "application/pdf" });

/** The component showing the programme, opened at `page`. */
const drawing = (page = 1) => mountForTest(component, { params: { src: programme, page }, fallback: "The regatta's programme" });

/** The bar's buttons and the page's number. */
function bar(target: HTMLElement) {
  const [previous, next] = Array.from(target.querySelectorAll<HTMLButtonElement>("button"));
  return { previous, next, count: target.querySelector(`.${CLASSES.count}`)?.textContent };
}

afterEach(() => {
  drawn.length = 0;
  pdf.numPages = 3;
});

describe("pageIn and countText", () => {
  it("holds a page to the document's, the first for one that isn't a number", () => {
    expect([pageIn(0, 3), pageIn(2, 3), pageIn(9, 3), pageIn(2.4, 3), pageIn(Number.NaN, 3)]).toEqual([1, 2, 3, 2, 1]);
  });

  it("writes the page's number and the count", () => {
    expect(countText(2, 5)).toBe("Page 2 of 5");
  });
});

describe("embed-pdf", () => {
  it("draws the first page, labelled by the fallback, with Previous disabled", async () => {
    const shown = drawing();
    await shown.settled();
    expect(drawn).toEqual([1]);
    expect(shown.target.querySelector(`.${CLASSES.root}`)?.getAttribute("aria-label")).toBe("The regatta's programme");
    expect(shown.target.querySelector(`.${CLASSES.page}`)?.getAttribute("aria-label")).toBe("The regatta's programme, page 1 of 3");
    const { previous, next, count } = bar(shown.target);
    expect([previous?.disabled, next?.disabled, count]).toEqual([true, false, "Page 1 of 3"]);
    shown.destroy();
  });

  it("turns the pages with Next and Previous, Next disabled on the last", async () => {
    const shown = drawing(2);
    await shown.settled();
    bar(shown.target).next?.click();
    await vi.waitFor(() => { expect(drawn).toEqual([2, 3]); });
    expect([bar(shown.target).next?.disabled, bar(shown.target).count]).toEqual([true, "Page 3 of 3"]);
    bar(shown.target).previous?.click();
    await vi.waitFor(() => { expect(drawn).toEqual([2, 3, 2]); });
    expect(bar(shown.target).count).toBe("Page 2 of 3");
    shown.destroy();
  });

  it("draws only the last page asked for when the reader clicks faster than pages come", async () => {
    const shown = drawing();
    await shown.settled();
    bar(shown.target).next?.click();
    bar(shown.target).next?.click();
    await vi.waitFor(() => { expect(bar(shown.target).count).toBe("Page 3 of 3"); });
    await vi.waitFor(() => { expect(drawn).toEqual([1, 3]); });
    shown.destroy();
  });

  it("opens at the last page for a page past the end", async () => {
    const shown = drawing(7);
    await shown.settled();
    expect(drawn).toEqual([3]);
    shown.destroy();
  });

  it("shows a one-page PDF without the bar", async () => {
    pdf.numPages = 1;
    const shown = drawing();
    await shown.settled();
    expect(shown.target.querySelector<HTMLElement>(`.${CLASSES.bar}`)?.hidden).toBe(true);
    shown.destroy();
  });

  it("fails on a file pdf.js can't read, naming it, and shows the fallback", async () => {
    const unreadable = Promise.reject(new Error("Invalid PDF structure"));
    unreadable.catch(() => {});
    const { getDocument } = await import("pdfjs-dist");
    vi.mocked(getDocument).mockReturnValueOnce({ ...loading, promise: unreadable } as unknown as ReturnType<typeof getDocument>);
    const shown = drawing();
    await shown.settled();
    expect(shown.failures).toEqual(["programme.pdf isn't a PDF pdf.js can read"]);
    expect(shown.target.textContent).toBe("The regatta's programme");
    shown.destroy();
  });

  it("stops pdf.js when the drawing goes", async () => {
    const shown = drawing();
    await shown.settled();
    shown.destroy();
    expect(loading.destroy).toHaveBeenCalled();
  });
});
