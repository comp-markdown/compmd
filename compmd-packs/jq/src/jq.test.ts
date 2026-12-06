// The component with jq itself, which runs in Node as in a page: what it outputs, as text or JSON, and how it fails.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component, { run, type Params } from "./jq.ts";

const ISSUES = [
  { number: 41, title: "Spring tides", sent: true },
  { number: 43, title: "Night ferries", sent: false },
];

describe("run", () => {
  it("writes each output pretty-printed, as the jq command does", async () => {
    expect(await run({ code: "map(select(.sent)) | .[0]", input: ISSUES, raw: false })).toBe('{\n  "number": 41,\n  "title": "Spring tides",\n  "sent": true\n}');
    expect(await run({ code: ".[].number", input: ISSUES, raw: false })).toBe("41\n43");
  });

  it("writes strings as text with raw, and runs over null with no input", async () => {
    expect(await run({ code: ".[].title", input: ISSUES, raw: true })).toBe("Spring tides\nNight ferries");
    expect(await run({ code: ".[].title", input: ISSUES, raw: false })).toBe('"Spring tides"\n"Night ferries"');
    expect(await run({ code: ". == null", raw: false })).toBe("true");
  });

  it("takes any JSON value, a string or a number too", async () => {
    expect(await run({ code: "ascii_upcase", input: "quay", raw: true })).toBe("QUAY");
    expect(await run({ code: ". * 2", input: 21, raw: false })).toBe("42");
  });

  it("fails with what jq wrote, as it wrote it, for a query that doesn't compile or fails on its input", async () => {
    await expect(run({ code: ".harbour", input: 3, raw: false })).rejects.toThrow('jq: error (at /dev/stdin:0): Cannot index number with string ("harbour")');
    await expect(run({ code: "{", raw: false })).rejects.toThrow(/^jq: error: syntax error, unexpected end of file[\s\S]*jq: 1 compile error$/);
  });
});

describe("jq", () => {
  const shown = (params: Params) => mountForTest(component, { params: { ...params }, fallback: "map(select(.sent))" });

  it("shows the output as a code block, and again when the input changes", async () => {
    const mounted = shown({ code: ".[].number", input: ISSUES, raw: false });
    await mounted.settled();
    expect(mounted.target.querySelector("pre.jq-output > code")?.textContent).toBe("41\n43");
    mounted.update({ code: ".[].number", input: ISSUES.slice(1), raw: false });
    await mounted.settled();
    expect(mounted.target.querySelector("pre.jq-output > code")?.textContent).toBe("43");
    mounted.destroy();
  });

  it("fails with jq's message and shows the query, then shows the output once the query is fixed", async () => {
    const mounted = shown({ code: ".harbour", input: 3, raw: false });
    await mounted.settled();
    expect(mounted.failures).toEqual(['jq: error (at /dev/stdin:0): Cannot index number with string ("harbour")']);
    expect(mounted.target.textContent).toBe("map(select(.sent))");
    mounted.update({ code: ". + 1", input: 3, raw: false });
    await mounted.settled();
    expect(mounted.target.querySelector("pre.jq-output")?.textContent).toBe("4");
    mounted.destroy();
  });
});
