// What a use frame's component throws after its `mount` or `update` returned, nothing catching it (spec §7.4, *A
// component that throws later*): an observer's callback, a timer, a promise. The frame holds one use, so whatever
// throws here is its component's; a page frame holds many, and says nothing.

import { messageOf } from "../message-of.ts";

/** The events a window fires for an error nothing caught. */
export interface ErrorEvents {
  addEventListener(type: "error", listener: (event: { error?: unknown; message?: string }) => void): void;
  addEventListener(type: "unhandledrejection", listener: (event: { reason?: unknown }) => void): void;
}

/**
 * What is reported of an error the browser keeps from the frame's code: WebKit gives a strict frame's `blob:` modules'
 * errors as "Script error.", with no error, since their origin isn't the frame's. Its console has the error.
 */
export const HIDDEN = "an error the browser shows only in its console";

/**
 * The text of an `error` event: its error's, or `HIDDEN` for one the browser hid. An event with no error and another
 * message is the browser's notice, not a throw (Chrome's "ResizeObserver loop completed with undelivered
 * notifications."): none.
 */
function errorText({ error, message }: { error?: unknown; message?: string }): string | undefined {
  if (error !== undefined && error !== null) return messageOf(error);
  return message === "Script error." ? HIDDEN : undefined;
}

/**
 * Reports each error `window` sees that nothing caught, with `report`, once for each message until `updated()`: a
 * component that throws at each frame of an animation is reported once, not sixty times a second. The browser still
 * logs it in its console.
 *
 * @example
 * const uncaught = reportUncaught(window, (message) => parent.uncaught(message));
 * uncaught.updated(); // at each `part`
 */
export function reportUncaught(window: ErrorEvents, report: (message: string) => void): { updated(): void } {
  const reported = new Set<string>();
  const once = (message: string) => {
    if (reported.has(message)) return;
    reported.add(message);
    report(message);
  };
  window.addEventListener("error", (event) => {
    const text = errorText(event);
    if (text !== undefined) once(text);
  });
  window.addEventListener("unhandledrejection", (event) => {
    once(messageOf(event.reason));
  });
  return {
    updated: () => {
      reported.clear();
    },
  };
}
