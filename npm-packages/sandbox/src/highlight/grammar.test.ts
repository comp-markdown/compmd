import { describe, expect, it } from "vitest";
import { asWritten, COMPMD } from "./grammar.ts";

describe("asWritten", () => {
  it("puts a definition's signature and body in a fence, and leaves an example as it is", () => {
    expect(asWritten("params:\n  a: string\n---\n**{{a}}**")).toEqual({ code: "```compmd component=it\nparams:\n  a: string\n---\n**{{a}}**\n```", fenced: true });
    expect(asWritten("---\ntitle: A\n---\n# A")).toEqual({ code: "---\ntitle: A\n---\n# A", fenced: false });
    expect(asWritten(":: badge[New]")).toEqual({ code: ":: badge[New]", fenced: false });
  });

  it("fences a body that holds a fence with a longer one", () => {
    expect(asWritten("a: 1\n---\nText.").code.startsWith("```compmd")).toBe(true);
    expect(asWritten("a: 1\n---\n```sh\nls\n```").code.startsWith("````compmd")).toBe(true);
  });
});

describe("COMPMD", () => {
  it("is @compmd/textmate's grammar, named compmd, with the languages it embeds", () => {
    expect(COMPMD.name).toBe("compmd");
    expect(COMPMD.scopeName).toBe("text.html.markdown.compmd");
    expect(COMPMD.embeddedLangs).toEqual(["markdown", "yaml", "toml", "json"]);
  });
});
