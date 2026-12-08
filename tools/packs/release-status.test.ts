import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { backlogOf, reportLines, type Git } from "./release-status.ts";

const ARTIFACT = { name: "CompMD", repository: ".", tags: "v[0-9]*", paths: ["crates", "npm-packages"] };

describe("backlogOf", () => {
  it("lists the commits since the artifact's last tag that touch its paths", () => {
    const asked: string[] = [];
    const git: Git = (repository, ...args) => {
      asked.push(`${repository}: ${args.join(" ")}`);
      return args[0] === "describe" ? "v0.17.0" : "8c0e0d2 blog: params rebased\n671e630 pack: picture warning";
    };
    assert.deepEqual(backlogOf(ARTIFACT, git), { name: "CompMD", tag: "v0.17.0", commits: ["8c0e0d2 blog: params rebased", "671e630 pack: picture warning"] });
    assert.deepEqual(asked, [".: describe --tags --abbrev=0 --match v[0-9]* HEAD", ".: log --oneline v0.17.0..HEAD -- crates npm-packages"]);
  });

  it("before a first release, every commit touching its paths; with none, no commits", () => {
    const git: Git = (_repository, ...args) => {
      if (args[0] === "describe") throw new Error("no names found");
      return "";
    };
    assert.deepEqual(backlogOf(ARTIFACT, git), { name: "CompMD", tag: undefined, commits: [] });
  });
});

describe("reportLines", () => {
  it("says what waits for each artifact's release, and the packs' versions npm doesn't have", () => {
    const lines = reportLines(
      [
        { name: "CompMD", tag: "v0.17.0", commits: ["8c0e0d2 blog: params rebased"] },
        { name: "the grammars", tag: "v0.5.0", commits: [] },
        { name: "the VS Code extension", tag: undefined, commits: ["a1 first", "b2 second"] },
      ],
      [{ pack: "jq", name: "@comp-markdown/jq", version: "0.1.1", tag: "jq-v0.1.1" }],
    );
    assert.deepEqual(lines, [
      "CompMD: 1 commit since v0.17.0, to release",
      "  8c0e0d2 blog: params rebased",
      "the grammars: nothing since v0.5.0",
      "the VS Code extension: 2 commits with no release yet, to release",
      "  a1 first",
      "  b2 second",
      "the packs: 1 version npm doesn't have, to release",
      "  @comp-markdown/jq 0.1.1",
    ]);
  });

  it("says when the packs have nothing waiting", () => {
    assert.deepEqual(reportLines([], []), ["the packs: npm has every version in versions.json"]);
  });
});
