import { describe, expect, it } from "vitest";
import { traceabilityFiles, traceabilityLink } from "./traceability.ts";

const PAGE = "https://compmd.dev/conformance/";

describe("traceabilityFiles", () => {
  it("names each file as the document names it, by its name in the conformance folder", () => {
    expect(traceabilityFiles({ "../../../conformance/traceability.comp.md": "# Conformance", "../../../conformance/traceability-codes.csv": "code" })).toEqual({
      "traceability.comp.md": "# Conformance",
      "traceability-codes.csv": "code",
    });
  });
});

describe("traceabilityLink", () => {
  it("points the spec to the site's spec page, at the same section", () => {
    expect(traceabilityLink("../spec/compmd-spec-v1.md", PAGE)).toBe("https://compmd.dev/spec/");
    expect(traceabilityLink("../spec/compmd-spec-v1.md#132-conformance-tests", PAGE)).toBe("https://compmd.dev/spec/#132-conformance-tests");
  });

  it("follows the site wherever it is published", () => {
    expect(traceabilityLink("../spec/compmd-spec-v1.md", "http://localhost:5299/conformance/")).toBe("http://localhost:5299/spec/");
  });

  it("points the set's README and its cases to the repository", () => {
    expect(traceabilityLink("README.md", PAGE)).toBe("https://github.com/comp-markdown/compmd/blob/main/conformance/README.md");
    expect(traceabilityLink("base-syntax/emphasis", PAGE)).toBe("https://github.com/comp-markdown/compmd/blob/main/conformance/base-syntax/emphasis");
  });
});
