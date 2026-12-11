// A page's address and site, and the component asking for the page as it draws. The host's side (the origin, the
// reader's confirmation, the page's frame) is in the sandbox's browser tests and `test/page.test.ts`.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component from "./embed-page.ts";
import { pageOf, siteOf } from "./page.ts";

describe("pageOf", () => {
  it("is the address as the browser writes it, for an https page", () => {
    expect(pageOf("https://compmd.dev")).toBe("https://compmd.dev/");
    expect(pageOf("https://compmd.dev/guides/authors?part=2#embeds")).toBe("https://compmd.dev/guides/authors?part=2#embeds");
  });

  it("refuses an address that isn't https, or that carries a user name or password", () => {
    for (const url of ["http://compmd.dev/", "javascript:alert(1)", "data:text/html,<p>Hi</p>", "https://reader:secret@compmd.dev/", "https://reader@compmd.dev/", "not an address"])
      expect(pageOf(url), url).toBeUndefined();
  });
});

describe("siteOf", () => {
  it("is the host, with its port, an international name as the browser spells it", () => {
    expect(siteOf("https://compmd.dev/guides/")).toBe("compmd.dev");
    expect(siteOf("https://example.com:8443/")).toBe("example.com:8443");
    // A Cyrillic "а" in place of the Latin one: shown as the other site it is.
    expect(siteOf("https://pаypal.example/")).toBe("xn--pypal-4ve.example");
  });
});

describe("embed-page", () => {
  it("shows the label and the page's site, and asks for the page as it draws, with no browser features", () => {
    const mounted = mountForTest(component, { params: { url: "https://compmd.dev/" }, fallback: "CompMD's site" });
    expect(mounted.target.textContent).toBe("CompMD's sitecompmd.devOpen the page");
    expect(mounted.frames).toEqual([{ url: "https://compmd.dev/", allow: [] }]);
    mounted.destroy();
  });

  it("shows the fallback, with a warning, for an address that isn't an https page's", () => {
    const mounted = mountForTest(component, { params: { url: "http://compmd.dev/" }, fallback: "CompMD's site" });
    expect(mounted.failures).toEqual(["This embed doesn't show http://compmd.dev/"]);
    expect(mounted.target.textContent).toBe("CompMD's site");
    expect(mounted.frames).toEqual([]);
    mounted.destroy();
  });
});
