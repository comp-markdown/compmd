import { describe, expect, it } from "vitest";
import { outsideAnswer } from "./outside-answer.ts";

describe("outsideAnswer", () => {
  it("is an empty page for a frame, and an empty script or stylesheet", () => {
    expect(outsideAnswer("document")).toEqual({ status: 200, contentType: "text/html", body: "<!doctype html>" });
    expect(outsideAnswer("script")).toEqual({ status: 200, contentType: "text/javascript", body: "" });
    expect(outsideAnswer("stylesheet")).toEqual({ status: 200, contentType: "text/css", body: "" });
  });

  it("is no content for anything else, which the check doesn't count as a failed request", () => {
    for (const type of ["image", "font", "fetch", "xhr", "media", "ping"]) expect(outsideAnswer(type)).toEqual({ status: 204, body: "" });
  });
});
