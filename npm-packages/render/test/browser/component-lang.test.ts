// A component's `lang` (spec §7.4): its box's language, the use's `lang` over the document's `md.lang` over the page's,
// `en` when none says; the new one, and an update, when it changes.
import { afterEach, describe, expect, it } from "vitest";
import type { Mount } from "../../src/contract.ts";
import { createPage } from "../../src/page.ts";
import type { ExpandedNode, ExpandedRoot } from "../../src/tree.ts";

let root: HTMLElement;
afterEach(() => {
  root.remove();
});

const param = (key: string, value: unknown) => ({ key, breakpoint: null, value });

/** A component that records the language it was given at each mount and update. */
function recording() {
  const langs: string[] = [];
  const mount: Mount = (_target, context) => {
    langs.push(context.lang);
    return { update: () => langs.push(context.lang) };
  };
  return { langs, mount };
}

const use = (...params: { key: string; breakpoint: null; value: unknown }[]): ExpandedNode => ({ type: "componentLeaf", name: "calendar", params, fallback: [{ type: "text", value: "A calendar" }] });

const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Renders `document` into a fresh root in the page, which is in `pageLang` when it is given one. */
function rendered(document: ExpandedRoot, pageLang?: string) {
  root = window.document.body.appendChild(window.document.createElement("main"));
  if (pageLang !== undefined) root.lang = pageLang;
  const { langs, mount } = recording();
  const page = createPage(root, { components: { calendar: mount } });
  page.render(document);
  return { langs, page };
}

describe("a component's language", () => {
  it("is en when nothing says, as md.lang's default", async () => {
    const { langs } = rendered({ type: "root", children: [use()] });
    await settled();
    expect(langs).toEqual(["en"]);
  });

  it("is the page's when the document says none, the document's over it, and the use's over both", async () => {
    const { langs } = rendered({ type: "root", lang: "fr", children: [use(), use(param("lang", "de"))] }, "pt");
    await settled();
    expect(langs).toEqual(["fr", "de"]);
    root.remove();
    const shown = rendered({ type: "root", children: [use()] }, "pt");
    await settled();
    expect(shown.langs).toEqual(["pt"]);
  });

  it("is the new one after a render that changes it, with an update", async () => {
    const { langs, page } = rendered({ type: "root", lang: "fr", children: [use()] });
    await settled();
    page.render({ type: "root", lang: "fr", children: [use(param("lang", "es"))] });
    await settled();
    expect(langs.at(-1)).toBe("es");
  });
});
