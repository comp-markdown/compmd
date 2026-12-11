import { describe, expect, it } from "vitest";
import { lengthOf } from "./file-length.ts";

const answer = (headers: Record<string, string>): Response => new Response(null, { headers });

/** An answer as a browser gives one of another origin's, which a test can't build with `new Response`. */
const fromAnotherOrigin = (headers: Record<string, string>): Response => {
  const response = answer(headers);
  Object.defineProperty(response, "type", { value: "cors" });
  return response;
};

describe("lengthOf", () => {
  it("is the Content-Length of a plain answer from the page's origin", () => {
    expect(lengthOf(answer({ "content-length": "2048" }))).toBe(2048);
    expect(lengthOf(answer({ "content-length": "0" }))).toBe(0);
    expect(lengthOf(answer({ "content-length": " 75 ", "content-encoding": "identity" }))).toBe(75);
  });

  it("is null without a Content-Length, as Vite's dev server answers", () => {
    expect(lengthOf(answer({ "content-type": "text/csv" }))).toBeNull();
  });

  it("is null for a compressed answer, whose length isn't the file's", () => {
    expect(lengthOf(answer({ "content-length": "30522", "content-encoding": "gzip" }))).toBeNull();
    expect(lengthOf(answer({ "content-length": "30522", "content-encoding": "br" }))).toBeNull();
  });

  it("is null for an answer from another origin, whose encoding the page can't see", () => {
    expect(lengthOf(fromAnotherOrigin({ "content-length": "30522" }))).toBeNull();
  });

  it("is null for a length that isn't a whole number of bytes", () => {
    for (const length of ["", "-1", "1.5", "12abc", "99999999999999999999"]) expect(lengthOf(answer({ "content-length": length })), length).toBeNull();
  });
});
