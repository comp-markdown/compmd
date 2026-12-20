import { describe, expect, it } from "vitest";
import { LoadSteps } from "./load-steps.ts";

/** A step that never finishes. */
const never = () => new Promise<never>(() => undefined);

describe("LoadSteps", () => {
  it("gives what each step gives, when it finishes in time", async () => {
    const steps = new LoadSteps(5_000);
    expect(await steps.run("launch", () => Promise.resolve("browser"))).toBe("browser");
    expect(await steps.run("load", () => Promise.resolve(2))).toBe(2);
  });

  it("reports a step still running at the deadline: its name, the steps before it with their times, and what the page did", async () => {
    const steps = new LoadSteps(30, () => Promise.resolve("The page's 3 frames."));
    await steps.run("launch", () => Promise.resolve());
    const error = await steps.run("settle", never).catch((thrown: unknown) => thrown as Error);
    expect(error.message).toMatch(/^settle hadn't finished after \d+ ms, \d+ ms into the 30 ms the page had to load\. Before it: launch \d+ ms\. The page's 3 frames\.$/);
  });

  it("reports a step that fails, with its error", async () => {
    const steps = new LoadSteps(5_000);
    const error = await steps.run("load", () => Promise.reject(new Error("net::ERR_CONNECTION_REFUSED"))).catch((thrown: unknown) => thrown as Error);
    expect(error.message).toMatch(/^load failed after \d+ ms: net::ERR_CONNECTION_REFUSED, \d+ ms into the 5000 ms the page had to load\. Before it: nothing\. $/);
  });

  it("doesn't wait on a page that says nothing of itself", async () => {
    const steps = new LoadSteps(10, never);
    const error = await steps.run("draw", never).catch((thrown: unknown) => thrown as Error);
    expect(error.message).toMatch(/The page said nothing of itself in 0\.5 s\.$/);
  });
});
