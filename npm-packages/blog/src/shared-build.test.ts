import { describe, expect, it } from "vitest";
import { SharedBuild } from "./shared-build.ts";

/** A build that counts how often it ran, each run giving its number. */
function counting() {
  let runs = 0;
  return {
    build: () => Promise.resolve(++runs),
    runs: () => runs,
  };
}

describe("SharedBuild", () => {
  it("builds once for fifty requests at once, as a post's page and its frames' files ask", async () => {
    const { build, runs } = counting();
    const shared = new SharedBuild(build);
    const builds = await Promise.all(Array.from({ length: 50 }, () => shared.get()));
    expect(new Set(builds)).toEqual(new Set([1]));
    expect(runs()).toBe(1);
  });

  it("builds again once dropped, as when a file it builds from changes", async () => {
    const { build } = counting();
    const shared = new SharedBuild(build);
    expect(await shared.get()).toBe(1);
    expect(await shared.get()).toBe(1);
    shared.drop();
    expect(await shared.get()).toBe(2);
  });

  it("tries again after a build that failed", async () => {
    let fail = true;
    const shared = new SharedBuild(() => (fail ? Promise.reject(new Error("F026 in a post")) : Promise.resolve("built")));
    await expect(shared.get()).rejects.toThrow("F026 in a post");
    fail = false;
    expect(await shared.get()).toBe("built");
  });
});
