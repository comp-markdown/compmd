// The component in happy-dom: the card's title, the file's name, kind and size in the box's language, and the button
// that asks the host to offer the file. Mounted with a context of the test's own, which records `open`: the browser
// tests run it through the host, where `open` offers the file.
import type { MountContext, MountedComponent } from "@compmd/pack/component";
import { describe, expect, it } from "vitest";
import component, { CLASSES, detailsOf, kindOf, sizeText, type FileDetails } from "./embed-file.ts";

const BUDGET: FileDetails = { name: "budget.csv", type: "text/csv", size: 2_400_000, modified: null };

/** The component showing `file` in a box of `lang`, labelled `fallback`, and the params it asked the host to open. */
function mounted(file: FileDetails, fallback = "The club's budget", lang = "en") {
  const target = document.body.appendChild(document.createElement("div"));
  const opened: [string, string | undefined][] = [];
  const context = {
    params: { src: file },
    fallback: { text: fallback, element: document.createElement("span") },
    lang,
    open: (param: string, how?: string) => opened.push([param, how]),
  } as unknown as MountContext;
  const shown = component(target, context) as MountedComponent;
  return { target, opened, shown };
}

describe("kindOf", () => {
  it("names a file's kind by its extension, then its media type, then its extension in capitals", () => {
    expect(kindOf("budget.XLSX", "")).toBe("Spreadsheet");
    expect(kindOf("minutes.pdf", "application/pdf")).toBe("PDF");
    expect(kindOf("wall.heic", "image/heic")).toBe("Image");
    expect(kindOf("track.flac", "audio/flac")).toBe("Audio");
    expect(kindOf("route.gpx", "application/gpx+xml")).toBe("GPX");
    expect(kindOf("README", "")).toBe("File");
  });
});

describe("sizeText", () => {
  it("writes a size in the largest unit it is at least one of, in the box's language", () => {
    expect(sizeText(512, "en")).toBe("512 bytes");
    expect(sizeText(2_400_000, "en")).toBe("2.4 MB");
    expect(sizeText(1_500, "en")).toBe("1.5 kB");
    expect(sizeText(3_000_000_000_000, "en")).toBe("3,000 GB");
    expect(sizeText(2_400_000, "de")).toBe("2,4 MB");
  });
});

describe("embed-file", () => {
  it("shows what the file is, then its name, kind and size", () => {
    const { target } = mounted(BUDGET);
    expect(target.querySelector(`.${CLASSES.name}`)?.textContent).toBe("The club's budget");
    expect(target.querySelector(`.${CLASSES.details}`)?.textContent).toBe(detailsOf(BUDGET, "en"));
    expect(detailsOf(BUDGET, "en")).toBe("budget.csv · Spreadsheet · 2.4 MB");
  });

  it("shows no size when the host can't tell it, never 0 bytes", () => {
    const { target } = mounted({ ...BUDGET, size: null });
    expect(target.querySelector(`.${CLASSES.details}`)?.textContent).toBe("budget.csv · Spreadsheet");
  });

  it("titles the card with the file's name when the fallback has no text", () => {
    const { target } = mounted(BUDGET, "");
    expect(target.querySelector(`.${CLASSES.name}`)?.textContent).toBe("budget.csv");
  });

  it("asks the host to offer the file when the reader presses Download", () => {
    const { target, opened } = mounted(BUDGET);
    const button = target.querySelector<HTMLButtonElement>(`.${CLASSES.download}`);
    expect(button?.getAttribute("aria-label")).toBe("Download budget.csv");
    button?.click();
    expect(opened).toEqual([["src", "save"]]);
  });

  it("shows a new file on update", () => {
    const { target, shown } = mounted(BUDGET);
    shown.update?.({ src: { name: "minutes.txt", type: "text/plain", size: 300, modified: null } }, {});
    expect(target.querySelector(`.${CLASSES.details}`)?.textContent).toBe("minutes.txt · Text · 300 bytes");
  });
});
