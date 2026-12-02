import { describe, expect, it } from "vitest";
import { HIDDEN, reportUncaught, type ErrorEvents } from "./uncaught.ts";

/** A window whose errors a test fires. */
function windowFiring() {
  const errors: ((event: { error?: unknown; message?: string }) => void)[] = [];
  const rejections: ((event: { reason?: unknown }) => void)[] = [];
  const window: ErrorEvents = {
    addEventListener(type: "error" | "unhandledrejection", listener: never) {
      if (type === "error") errors.push(listener);
      else rejections.push(listener);
    },
  };
  return {
    window,
    thrown: (event: { error?: unknown; message?: string }) => {
      for (const listener of errors) listener(event);
    },
    rejected: (reason: unknown) => {
      for (const listener of rejections) listener({ reason });
    },
  };
}

describe("reportUncaught", () => {
  it("reports what a timer throws and what a promise rejects with, as their messages", () => {
    const { window, thrown, rejected } = windowFiring();
    const reported: string[] = [];
    reportUncaught(window, (message) => reported.push(message));
    thrown({ error: new TypeError("Cannot read properties of undefined (reading 'x')") });
    rejected(new Error("The tiles didn't load"));
    rejected("no data");
    expect(reported).toEqual(["Cannot read properties of undefined (reading 'x')", "The tiles didn't load", "no data"]);
  });

  it("leaves out the browser's notices, which throw nothing", () => {
    const { window, thrown } = windowFiring();
    const reported: string[] = [];
    reportUncaught(window, (message) => reported.push(message));
    thrown({ error: null, message: "ResizeObserver loop completed with undelivered notifications." });
    expect(reported).toEqual([]);
  });

  it("says when the browser hid what was thrown, as WebKit does from a strict frame's modules", () => {
    const { window, thrown } = windowFiring();
    const reported: string[] = [];
    reportUncaught(window, (message) => reported.push(message));
    thrown({ error: null, message: "Script error." });
    expect(reported).toEqual([HIDDEN]);
  });

  it("reports each message once until the use updates, then again", () => {
    const { window, thrown } = windowFiring();
    const reported: string[] = [];
    const uncaught = reportUncaught(window, (message) => reported.push(message));
    for (let frame = 0; frame < 60; frame += 1) thrown({ error: new Error("boom") });
    expect(reported).toEqual(["boom"]);
    uncaught.updated();
    thrown({ error: new Error("boom") });
    expect(reported).toEqual(["boom", "boom"]);
  });
});
