// CodePen's links and embed, and the component asking for the embed only on the reader's click. The host's side (the
// click in the box, the origin, the embed's frame) is in the browser tests, `test/page.test.ts`.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import { codepen, penOf, playerOf } from "./codepen.ts";
import component from "./embed-codepen.ts";

describe("penOf", () => {
  it("reads a pen's link, its full page's and its details'", () => {
    for (const view of ["pen", "full", "details"]) expect(penOf(`https://codepen.io/Mamboleoo/${view}/XWJPxpZ`)).toEqual({ user: "Mamboleoo", id: "XWJPxpZ" });
    expect(penOf("https://codepen.io/team-name/pen/XWJPxpZ/?editors=1010")).toEqual({ user: "team-name", id: "XWJPxpZ" });
  });

  it("refuses any other address", () => {
    for (const url of [
      "http://codepen.io/Mamboleoo/pen/XWJPxpZ",
      "https://codepen.io/Mamboleoo",
      "https://codepen.io/Mamboleoo/embed/XWJPxpZ",
      "https://codepen.io/Mamboleoo/pen/XWJPxpZ/more",
      "https://codepen.example/Mamboleoo/pen/XWJPxpZ",
      "not an address",
    ])
      expect(penOf(url), url).toBeUndefined();
  });
});

describe("playerOf", () => {
  it("is the embed, showing the result", () => {
    expect(playerOf("https://codepen.io/Mamboleoo/full/XWJPxpZ")).toBe("https://codepen.io/Mamboleoo/embed/XWJPxpZ?default-tab=result");
    expect(playerOf("https://vimeo.com/76979871")).toBeUndefined();
  });
});

describe("embed-codepen", () => {
  it("shows the label and CodePen's name, and asks for the embed on the reader's click only", () => {
    const mounted = mountForTest(component, { params: { url: "https://codepen.io/Mamboleoo/pen/XWJPxpZ" }, fallback: "Walkers" });
    expect(mounted.target.textContent).toBe("WalkersCodePenRun");
    expect(mounted.frames).toEqual([]);
    mounted.target.querySelector("button")?.click();
    expect(mounted.frames).toEqual([{ url: "https://codepen.io/Mamboleoo/embed/XWJPxpZ?default-tab=result", allow: codepen.allow }]);
    mounted.destroy();
  });

  it("shows the fallback, with a warning, for an address that isn't a pen's", () => {
    const mounted = mountForTest(component, { params: { url: "https://codepen.io/Mamboleoo" }, fallback: "Louis's pens" });
    expect(mounted.failures).toEqual(["CodePen doesn't play https://codepen.io/Mamboleoo"]);
    expect(mounted.target.textContent).toBe("Louis's pens");
    mounted.destroy();
  });
});
