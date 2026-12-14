import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { CHANGELOG, COMPANION, cut, cutRevision, localDay, minorReleaseText, nextRevision, problems, releaseOf, releaseText, revisionOf, SPEC, unreleasedOf, type Files, type Git, type Repository } from "./spec-revision.ts";

const FILES: Files = {
  spec: "# CompMD Specification v1 (draft)\n\n**Version 1.0-draft.13. Last changed 2026-11-17.** Every change is in the changelog.\n\n## 1. Status\n\nThis is a working draft of CompMD version 1. It specifies document format only.\n",
  companion: "# CompMD packs on a registry, version 1 (draft)\n\n**Version 1.0-draft.13, with the spec. Last changed 2026-11-02, in 1.0-draft.9.**\n",
  changelog:
    "# Changelog\n\nChanges, newest first. Version 1 is a draft until it is published; until then, a change can break documents written against an earlier draft, and its entry says so. Each entry is a revision.\n\n## Version 1 (draft)\n\n### Unreleased\n\n- **A change (§2).** Said.\n\n### 1.0-draft.13, 2026-11-17\n\n- Older.\n",
};

/** A git with `tags`, where `changed` paths differ from every tag. */
const gitWith = (tags: string[], changed: string[] = []): Git => ({ hasTag: (tag) => tags.includes(tag), changedSince: (_, paths) => paths.filter((path) => changed.includes(path)) });

describe("revisionOf and nextRevision", () => {
  it("read a draft's and a release's header, and number the next draft", () => {
    assert.equal(revisionOf(FILES.spec), "1.0-draft.13");
    assert.equal(revisionOf("**Version 1.0. Last changed 2027-01-04.**"), "1.0");
    assert.equal(revisionOf("**Version 1, draft. Last changed 2026-11-03.**"), undefined);
    assert.equal(nextRevision("1.0-draft.13"), "1.0-draft.14");
    assert.equal(nextRevision("1.0"), "1.1-draft.1");
  });

  it("give the release a draft leads to, and after a release the next minor version", () => {
    assert.equal(releaseOf("1.0-draft.13"), "1.0");
    assert.equal(releaseOf("1.1-draft.2"), "1.1");
    assert.equal(releaseOf("1.0"), "1.1");
    assert.equal(releaseOf("1.9"), "1.10");
  });
});

describe("localDay", () => {
  it("gives the day of this machine's calendar, late in the evening and early in the morning", () => {
    assert.equal(localDay(new Date(2026, 10, 23, 23, 30)), "2026-11-23");
    assert.equal(localDay(new Date(2026, 0, 1, 0, 15)), "2026-01-01");
  });
});

describe("unreleasedOf", () => {
  it("gives the entries under Unreleased, empty when there are none, and nothing without the heading", () => {
    assert.equal(unreleasedOf(FILES.changelog), "- **A change (§2).** Said.");
    assert.equal(unreleasedOf("## V\n\n### Unreleased\n\n### 1.0-draft.13, 2026-11-17\n"), "");
    assert.equal(unreleasedOf("## V\n\n### 1.0-draft.13, 2026-11-17\n"), undefined);
  });

  it("reads a changelog with CRLF line endings, and a cut keeps them", () => {
    const crlf = FILES.changelog.replaceAll("\n", "\r\n");
    assert.equal(unreleasedOf(crlf), "- **A change (§2).** Said.");
    assert.match(cut({ ...FILES, changelog: crlf }, "2026-11-20", false).changelog, /\r\n### 1\.0-draft\.14, 2026-11-20\r\n/);
  });
});

describe("cut", () => {
  it("makes Unreleased the next revision, in the changelog, the spec's header and the companion's", () => {
    const next = cut(FILES, "2026-11-20", false);
    assert.equal(next.revision, "1.0-draft.14");
    assert.match(next.changelog, /\n### 1\.0-draft\.14, 2026-11-20\n\n- \*\*A change/);
    assert.doesNotMatch(next.changelog, /Unreleased/);
    assert.match(next.spec, /^\*\*Version 1\.0-draft\.14\. Last changed 2026-11-20\.\*\* Every change/m);
    assert.match(next.companion, /^\*\*Version 1\.0-draft\.14, with the spec\. Last changed 2026-11-02, in 1\.0-draft\.9\.\*\*$/m);
    assert.match(cut(FILES, "2026-11-20", true).companion, /Last changed 2026-11-20, in 1\.0-draft\.14\./);
  });

  it("cuts a release's revision, 1.0, from a draft", () => {
    const release = cut(FILES, "2027-01-04", true, true);
    assert.equal(release.revision, "1.0");
    assert.match(release.spec, /^\*\*Version 1\.0\. Last changed 2027-01-04\.\*\*/m);
    assert.equal(revisionOf(release.spec), "1.0");
    assert.match(release.changelog, /\n### 1\.0, 2027-01-04\n/);
    assert.match(release.companion, /^\*\*Version 1\.0, with the spec\. Last changed 2027-01-04, in 1\.0\.\*\*$/m);
  });

  it("takes a release's draft wording away, changing nothing else", () => {
    const release = cut(FILES, "2027-01-04", false, true);
    assert.equal(release.spec, "# CompMD Specification v1\n\n**Version 1.0. Last changed 2027-01-04.** Every change is in the changelog.\n\n## 1. Status\n\nThis is version 1.0 of CompMD. It specifies document format only.\n");
    assert.equal(release.companion, "# CompMD packs on a registry, version 1\n\n**Version 1.0, with the spec. Last changed 2026-11-02, in 1.0-draft.9.**\n");
    assert.equal(
      release.changelog,
      "# Changelog\n\nChanges, newest first. Version 1 is published: a minor version only adds to it, and a breaking change is a new major version (spec §1). Each entry is a revision.\n\n## Version 1\n\n### 1.0, 2027-01-04\n\n- **A change (§2).** Said.\n\n### 1.0-draft.13, 2026-11-17\n\n- Older.\n",
    );
    assert.equal(cut(FILES, "2026-11-20", false).spec.includes("(draft)"), true, "a draft keeps its wording");
  });

  it("refuses a release whose draft wording isn't all there, naming what is missing", () => {
    const companion = FILES.companion.replace(" (draft)", "");
    const changelog = FILES.changelog.replace("## Version 1 (draft)", "## Version 1");
    assert.throws(() => releaseText({ ...FILES, companion, changelog }, "1.0"), /some isn't there: companion: the title's "\(draft\)"; changelog: "## Version … \(draft\)"$/);
  });

  it("cuts a minor release, 1.1, from the release before it or from its draft, the spec's first sentence naming it", () => {
    const published = cut(FILES, "2027-01-04", false, true);
    const unreleased = published.changelog.replace("## Version 1\n\n", "## Version 1\n\n### Unreleased\n\n- **Another (§3).** Said.\n\n");
    const minor = cut({ ...published, changelog: unreleased }, "2027-03-01", true, true);
    assert.equal(minor.revision, "1.1");
    assert.equal(minor.spec, "# CompMD Specification v1\n\n**Version 1.1. Last changed 2027-03-01.** Every change is in the changelog.\n\n## 1. Status\n\nThis is version 1.1 of CompMD. It specifies document format only.\n");
    assert.equal(minor.companion, "# CompMD packs on a registry, version 1\n\n**Version 1.1, with the spec. Last changed 2027-03-01, in 1.1.**\n");
    assert.match(minor.changelog, /\n## Version 1\n\n### 1\.1, 2027-03-01\n\n- \*\*Another/);
    const draft = cut({ ...published, changelog: unreleased }, "2027-02-01", false);
    assert.equal(draft.revision, "1.1-draft.1");
    const fromDraft = cut({ ...draft, changelog: unreleased }, "2027-03-01", false, true);
    assert.equal(fromDraft.revision, "1.1");
    assert.match(fromDraft.spec, /This is version 1\.1 of CompMD\./);
  });

  it("refuses a minor release whose spec doesn't say which version it is", () => {
    const published = cut(FILES, "2027-01-04", false, true);
    assert.throws(() => minorReleaseText({ ...published, spec: published.spec.replace("This is version 1.0 of CompMD.", "Hello.") }, "1.1"), /"This is version … of CompMD\.", but it isn't there/);
  });

  it("leaves none of the draft wording in the spec as it is, version 1 being released", () => {
    const read = (path: string) => readFileSync(join(import.meta.dirname, "../..", path), "utf8");
    assert.doesNotMatch(read(SPEC), /\(draft\)|working draft/);
    assert.doesNotMatch(read(COMPANION), /\(draft\)/);
    assert.doesNotMatch(read(CHANGELOG), /## Version 1 \(draft\)|is a draft until/);
  });

  it("refuses a changelog with nothing unreleased, and headers it can't read", () => {
    assert.throws(() => cut({ ...FILES, changelog: "## V\n\n### Unreleased\n\n" }, "2026-11-20", false), /nothing under "### Unreleased"/);
    assert.throws(() => cut({ ...FILES, spec: "no header" }, "2026-11-20", false), /names no revision/);
    assert.throws(() => cut({ ...FILES, companion: "no header" }, "2026-11-20", false), /compmd-registry-v1\.md's header/);
  });
});

describe("cutRevision", () => {
  /** A repository folder holding `FILES`; and a git with `tags`, recording what it was asked, whose commit `fails` if given. */
  const repository = (tags: string[], fails?: string) => {
    const root = mkdtempSync(join(tmpdir(), "spec-revision-"));
    mkdirSync(join(root, "spec"));
    writeFileSync(join(root, SPEC), FILES.spec);
    writeFileSync(join(root, COMPANION), FILES.companion);
    writeFileSync(join(root, CHANGELOG), FILES.changelog);
    const asked: string[] = [];
    const git: Repository = {
      ...gitWith(tags),
      commit: (message) => {
        asked.push(`commit ${message}`);
        if (fails !== undefined) throw new Error(fails);
      },
      tag: (name) => {
        asked.push(`tag ${name}`);
      },
    };
    const files = () => [SPEC, COMPANION, CHANGELOG].map((path) => readFileSync(join(root, path), "utf8"));
    return { root, git, asked, files };
  };

  it("writes the next revision, commits it and tags it", () => {
    const { root, git, asked, files } = repository(["spec-v1.0-draft.13"]);
    assert.equal(cutRevision(root, "2026-11-20", git), "1.0-draft.14");
    assert.deepEqual(asked, ["commit spec: 1.0-draft.14", "tag spec-v1.0-draft.14"]);
    assert.equal(revisionOf(files()[0] ?? ""), "1.0-draft.14");
  });

  it("leaves the three files as they were when the commit fails", () => {
    const { root, git, files } = repository(["spec-v1.0-draft.13"], "a hook refused it");
    assert.throws(() => cutRevision(root, "2026-11-20", git), /the commit failed, and the three files are as they were: a hook refused it/);
    assert.deepEqual(files(), [FILES.spec, FILES.companion, FILES.changelog]);
  });

  it("stops before anything is written when the next revision's tag exists, or the current one's is missing", () => {
    const tagged = repository(["spec-v1.0-draft.13", "spec-v1.0-draft.14"]);
    assert.throws(() => cutRevision(tagged.root, "2026-11-20", tagged.git), /spec-v1\.0-draft\.14 exists already: nothing was written/);
    assert.deepEqual([tagged.files(), tagged.asked], [[FILES.spec, FILES.companion, FILES.changelog], []]);
    const untagged = repository([]);
    assert.throws(() => cutRevision(untagged.root, "2026-11-20", untagged.git), /1\.0-draft\.13 has no tag spec-v1\.0-draft\.13, so whether spec\/compmd-registry-v1\.md changed since it can't be told/);
    assert.deepEqual(untagged.files(), [FILES.spec, FILES.companion, FILES.changelog]);
  });
});

describe("problems", () => {
  const clean: Files = { ...FILES, changelog: "## V\n\n### 1.0-draft.13, 2026-11-17\n\n- Older.\n" };

  it("finds none in a spec its tag holds, with nothing unreleased", () => {
    assert.deepEqual(problems(clean, gitWith(["spec-v1.0-draft.13"])), []);
  });

  it("finds a revision without its tag, a spec changed since it, and unreleased entries", () => {
    assert.deepEqual(problems(clean, gitWith([])), ["the spec's revision 1.0-draft.13 has no tag spec-v1.0-draft.13"]);
    assert.deepEqual(problems(clean, gitWith(["spec-v1.0-draft.13"], ["spec/compmd-spec-v1.md"])), ["spec/compmd-spec-v1.md changed since spec-v1.0-draft.13"]);
    assert.deepEqual(problems(FILES, gitWith(["spec-v1.0-draft.13"])), ['spec/CHANGELOG.md has entries under "### Unreleased"']);
    assert.deepEqual(problems({ ...clean, spec: "no header" }, gitWith([])), ["spec/compmd-spec-v1.md's header names no revision"]);
  });
});
