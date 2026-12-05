import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deprecateArgs, deprecatePlaceholders, isPlaceholder, type Steps } from "./deprecate-placeholders.ts";
import type { PublishedVersion } from "./registry.ts";

/** Steps with npm having `registry`'s versions, recording what they were asked. */
function stubs(registry: Record<string, PublishedVersion[]>) {
  const done: string[] = [];
  const log: string[] = [];
  const steps: Steps = {
    published: (name) => Promise.resolve(registry[name] ?? []),
    npm: (args) => {
      done.push(args.join(" "));
    },
    log: (line) => {
      log.push(line);
    },
  };
  return { steps, done, log };
}

const REGISTRY: Record<string, PublishedVersion[]> = {
  "@comp-markdown/card": [{ version: "0.0.0-stage" }, { version: "0.0.0" }, { version: "0.2.0" }, { version: "0.10.0" }],
  "@comp-markdown/mermaid": [{ version: "0.0.0-stage", deprecated: "Old." }, { version: "0.1.0" }],
  "@comp-markdown/new": [{ version: "0.0.0" }],
};

describe("cargo make deprecate-placeholders", () => {
  it("deprecates each placeholder not deprecated yet, pointing to the pack's first version", async () => {
    const { steps, done } = stubs(REGISTRY);
    assert.equal(await deprecatePlaceholders(["card", "mermaid"], { dryRun: false }, steps), 0);
    assert.deepEqual(done, [deprecateArgs("@comp-markdown/card", "0.0.0-stage", "0.2.0").join(" "), deprecateArgs("@comp-markdown/card", "0.0.0", "0.2.0").join(" ")]);
  });

  it("leaves a pack with no version of its own, and says when there is nothing to do", async () => {
    const { steps, done, log } = stubs(REGISTRY);
    assert.equal(await deprecatePlaceholders(["new", "mermaid"], { dryRun: false }, steps), 0);
    assert.deepEqual(done, []);
    assert.deepEqual(log, ["@comp-markdown/new: no version of its own yet, its placeholders left as they are", "no placeholder to deprecate"]);
  });

  it("with --dry-run, says what it would run, and runs nothing", async () => {
    const { steps, done, log } = stubs(REGISTRY);
    assert.equal(await deprecatePlaceholders(["card"], { dryRun: true }, steps), 0);
    assert.deepEqual(done, []);
    assert.match(log[0] ?? "", /^@comp-markdown\/card@0\.0\.0-stage: would run npx --yes npm@[\d.]+ deprecate @comp-markdown\/card@0\.0\.0-stage A placeholder with no code: install 0\.2\.0 or later$/);
  });

  it("refuses a name that isn't a pack's, doing nothing", async () => {
    const { steps, done } = stubs(REGISTRY);
    assert.equal(await deprecatePlaceholders(["card", "@comp-markdown/card"], { dryRun: false }, steps), 2);
    assert.deepEqual(done, []);
  });

  it("knows a placeholder's version", () => {
    assert.deepEqual(["0.0.0", "0.0.0-stage", "0.0.1", "0.1.0"].map(isPlaceholder), [true, true, false, false]);
  });
});
