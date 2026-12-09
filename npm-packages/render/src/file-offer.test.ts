import { describe, expect, it } from "vitest";
import { offerIn } from "./file-offer.ts";

describe("offerIn", () => {
  it("keeps save and view, and leaves anything else to the host", () => {
    expect([offerIn("save"), offerIn("view"), offerIn(undefined), offerIn("print"), offerIn(1)]).toEqual(["save", "view", undefined, undefined, undefined]);
  });
});
