import { expect, it } from "vitest";
import { idOf } from "./page-place.ts";

it("names the id a hash leads to, its percent-encoding undone", () => {
  expect(idOf("#high-water")).toBe("high-water");
  expect(idOf("#caf%C3%A9")).toBe("café");
});

it("names none for an empty hash, or one that can't be decoded", () => {
  expect(idOf("")).toBeUndefined();
  expect(idOf("#")).toBeUndefined();
  expect(idOf("#%FF")).toBeUndefined();
});
