// Where a wheel over a framed drawing went, for a test whose box didn't scroll (CMD-849): on CI's runner one did nothing,
// and the log couldn't say whether it was lost or late.
import type { ElementHandle, Frame, Locator, Page } from "playwright";

interface WheelLog {
  wheelsSeen: string[];
}

/** Notes each wheel a document gets from now on, without holding it up. */
function noteWheels() {
  const log = globalThis as unknown as WheelLog;
  log.wheelsSeen = [];
  addEventListener("wheel", (event) => log.wheelsSeen.push(`${String(event.deltaX)} at ${String(event.clientX)},${String(event.clientY)}`), { capture: true, passive: true });
}

/** The wheels a document got, and whether it says the pointer is over it. */
function wheelsNoted() {
  const wheels = (globalThis as unknown as WheelLog).wheelsSeen;
  return `${wheels.length > 0 ? wheels.join(" | ") : "no wheel"}, ${document.documentElement.matches(":hover") ? "hovered" : "not hovered"}`;
}

/** The framed drawing a wheel is sent over: its page, its frame, and the box's view that scrolls. */
export interface WheelTarget {
  page: Page;
  frame: Frame;
  frameElement: ElementHandle<HTMLIFrameElement>;
  view: Locator;
}

/** Starts noting the wheels of the page and of the frame; what it returns says where they went, when asked. */
export async function wheelReport({ page, frame, frameElement, view }: WheelTarget): Promise<(pointer: { x: number; y: number }) => Promise<string>> {
  await page.evaluate(noteWheels);
  await frame.evaluate(noteWheels);
  return async (pointer) => {
    const box = await frameElement.boundingBox();
    const scrolled = await view.evaluate((element) => `${String(element.scrollLeft)} of ${String(element.scrollWidth - element.clientWidth)}`);
    return [
      `The page got: ${await page.evaluate(wheelsNoted)}.`,
      `The frame got: ${await frame.evaluate(wheelsNoted)}.`,
      `The pointer was at ${JSON.stringify(pointer)}, the frame is now at ${JSON.stringify(box)}, the view is now scrolled ${scrolled}.`,
    ].join(" ");
  };
}
