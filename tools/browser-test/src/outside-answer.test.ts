import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { outsideAnswer } from "./outside-answer.ts";

describe("outsideAnswer", () => {
  it("answers a frame with an empty page, a script or style sheet empty, and anything else with no content", () => {
    assert.deepEqual(outsideAnswer("document"), { status: 200, contentType: "text/html", body: "<!doctype html>" });
    assert.deepEqual(outsideAnswer("script"), { status: 200, contentType: "text/javascript", body: "" });
    assert.deepEqual(outsideAnswer("stylesheet"), { status: 200, contentType: "text/css", body: "" });
    assert.deepEqual(outsideAnswer("image"), { status: 204, body: "" });
  });
});
