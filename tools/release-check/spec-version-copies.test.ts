import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { specCopyProblems, specVersionIn } from "./spec-version-copies.ts";

describe("the spec version's copies", () => {
  it("name each file at another version, each version found once", () => {
    const files: Record<string, string> = { "a.json": '"spec": "1.1", "spec": "1.1"', "b.md": '"spec": "1.2"', "c.md": '"spec": "1.0", "spec": "1.2"' };
    const copies = Object.keys(files).map((file) => ({ file, pattern: /"spec": "([^"]+)"/g }));
    assert.deepEqual(specCopyProblems((file) => files[file] ?? "", "1.2", copies), ["a.json names spec version 1.1, not 1.2 (compmd::SPEC_VERSION)", "c.md names spec version 1.0, not 1.2 (compmd::SPEC_VERSION)"]);
  });

  it("name a file that no longer names it, so the list can't go stale", () => {
    const [problem = ""] = specCopyProblems(() => "nothing here", "1.2", [{ file: "a.md", pattern: /"spec": "([^"]+)"/g }]);
    assert.match(problem, /^a\.md doesn't name the spec version/);
  });

  it("read the crate's definition", () => {
    assert.equal(specVersionIn('pub const SPEC_VERSION: &str = "1.2-draft.3";'), "1.2-draft.3");
    assert.equal(specVersionIn("pub const OTHER: &str = \"1.2\";"), undefined);
  });
});
