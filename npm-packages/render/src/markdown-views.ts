// The views of Markdown nodes (CommonMark and GFM, with alerts and math; spec §2.3): text, elements, code blocks that
// show as code, images whose files the caller gives, and code or math the caller's renderer draws.
import { CodeFrame } from "./code-frame.ts";
import { drawCodeLines } from "./code-lines.ts";
import { dropHighlight, highlightCode } from "./highlight-queue.ts";
import { resolveDestination, type DestinationKind } from "./destination.ts";
import type { FileChanges, FileReader } from "./file-readers.ts";
import type { ImageSource } from "./images.ts";
import { safeUrl } from "./html.ts";
import { lookupOwnEntry } from "./lookup.ts";
import { hostOf } from "./origin-host.ts";
import { destroyAll, patch, pendingTag, shapeOf, type Pass, type Surface, type View } from "./render.ts";
import { textOf, type ExpandedNode, type MarkdownNode } from "./tree.ts";

/** A node made by the renderer: an element with a tag, attributes, and text or children. */
interface ElementNode extends MarkdownNode {
  type: "compmdElement";
  tag: string;
  attributes?: Record<string, string>;
  text?: string;
}

const element = (tag: string, content: Omit<ElementNode, "type" | "tag"> = {}): ElementNode => ({ type: "compmdElement", tag, ...content });

export function textView(surface: Surface, node: MarkdownNode, key: string | undefined): View {
  const dom = surface.document.createTextNode(textOf(node.value));
  return {
    shape: "text",
    key,
    dom,
    update: (next) => {
      const value = textOf((next as MarkdownNode).value);
      if (dom.data !== value) dom.data = value;
    },
    destroy: () => undefined,
  };
}

/** How a Markdown node renders: its element, and either its text or the nodes inside it. */
interface Rendering {
  tag: string;
  attributes: Record<string, string>;
  text?: string;
  children?: readonly ExpandedNode[];
}

const ALERT_TITLES: Record<string, string> = { note: "Note", tip: "Tip", important: "Important", warning: "Warning", caution: "Caution" };

/**
 * A link's or an image's URL: a pack's file (`pack`) where the host serves it, spec §12.3, `undefined` for none; any
 * other relative one as the host resolves it.
 */
function urlOf(surface: Surface, node: MarkdownNode, kind: DestinationKind): string | undefined {
  const url = textOf(node.url);
  return node.pack === true ? surface.packFile?.(url) : resolveDestination(url, kind, surface.resolve);
}

/**
 * Raw HTML's attributes with a link's `href` and an image's `src` resolved by the host, each dropped when what it
 * resolves to isn't a URL a page may follow or show (`safeUrl`).
 */
function htmlAttributes(surface: Surface, tag: string, attributes: Record<string, string>): Record<string, string> {
  if (surface.resolve === undefined) return attributes;
  const resolved: Record<string, string> = {};
  for (const [name, value] of Object.entries(attributes)) {
    if (name !== "href" && name !== "src") resolved[name] = value;
    else {
      const url = safeUrl(resolveDestination(value, tag === "img" ? "image" : "link", surface.resolve), surface.ownSchemes);
      if (url !== undefined) resolved[name] = url;
    }
  }
  return resolved;
}

/**
 * A `#heading` link to a heading of the root it is in, with the root's prefix (`pass.anchors`): an example's headings
 * are its own, so an example's `#notes` reaches its own `## Notes`, not the page's (spec §12.3, §15). A link to
 * anything else, the page's headings, a passage (`#:~:text=`), is left as it is.
 */
function inRoot(url: string | undefined, pass: Pass): string | undefined {
  if (url === undefined || !pass.anchors || !url.startsWith("#")) return url;
  return pass.headings.has(fragmentOf(url)) ? `#${pass.anchors}${url.slice(1)}` : url;
}

/** A `#` link's target, its percent-encoding undone, as an anchor is written (`#caf%C3%A9` is `café`). */
function fragmentOf(url: string): string {
  try {
    return decodeURIComponent(url.slice(1));
  } catch {
    return url.slice(1);
  }
}

function linkOrText(url: string | undefined, title: unknown, children: readonly ExpandedNode[], schemes: readonly string[]): Rendering {
  const href = url === undefined ? undefined : safeUrl(url, schemes);
  if (href === undefined) return { tag: "span", attributes: {}, children };
  return { tag: "a", attributes: { href, ...(typeof title === "string" && title ? { title } : {}) }, children };
}

function image(url: string | undefined, alt: unknown, title: unknown, schemes: readonly string[]): Rendering {
  const src = url === undefined ? undefined : safeUrl(url, schemes);
  return { tag: "img", attributes: { ...(src === undefined ? {} : { src }), alt: textOf(alt), ...(typeof title === "string" && title ? { title } : {}) } };
}

function table(node: MarkdownNode): Rendering {
  const align = (node.align as (string | null)[] | undefined) ?? [];
  const rows = node.children ?? [];
  const row = (tr: ExpandedNode, cell: string) =>
    element("tr", {
      children: (tr.children ?? []).map((td, i) => element(cell, { ...(align[i] ? { attributes: { class: `compmd-align-${align[i] ?? ""}` } } : {}), children: td.children ?? [] })),
    });
  const [head, ...body] = rows;
  return { tag: "table", attributes: {}, children: [element("thead", { children: head ? [row(head, "th")] : [] }), element("tbody", { children: body.map((tr) => row(tr, "td")) })] };
}

/** The rendering of a Markdown node (CommonMark and GFM, with alerts and math; spec §2.3). */
function renderingOf(surface: Surface, node: MarkdownNode, pass: Pass): Rendering {
  const children = node.children ?? [];
  const plain = (tag: string, attributes: Record<string, string> = {}): Rendering => ({ tag, attributes, children });
  switch (node.type) {
    case "paragraph":
      return plain("p");
    case "heading": {
      // Its anchor is its id, so a `#heading` link reaches it (spec §12.3), with an example's own prefix; an empty
      // anchor makes no id.
      const anchor = textOf(node.anchor);
      return plain(`h${textOf(node.depth)}`, anchor ? { id: `${pass.anchors}${anchor}` } : {});
    }
    case "emphasis":
      return plain("em");
    case "strong":
      return plain("strong");
    case "delete":
      return plain("del");
    case "inlineCode":
      return { tag: "code", attributes: {}, text: textOf(node.value) };
    case "break":
      return { tag: "br", attributes: {} };
    case "thematicBreak":
      return { tag: "hr", attributes: {} };
    case "blockquote": {
      const type = typeof node.alert === "string" ? node.alert : undefined;
      if (type === undefined) return plain("blockquote", { class: "compmd-quote" });
      const title = element("p", { attributes: { class: "compmd-alert-title" }, text: ALERT_TITLES[type] ?? type });
      return { tag: "div", attributes: { class: `compmd-alert compmd-alert-${type}`, role: "note" }, children: [title, ...children] };
    }
    case "list": {
      const start = typeof node.start === "number" && node.start !== 1 && node.ordered === true ? { start: String(node.start) } : {};
      // A tight list's items hold their paragraphs without margins, as HTML renders them without `<p>` (CommonMark §5.3).
      const tight = node.spread === false ? { class: "compmd-tight" } : {};
      return plain(node.ordered === true ? "ol" : "ul", { ...start, ...tight });
    }
    case "listItem": {
      if (typeof node.checked !== "boolean") return plain("li");
      const box = element("input", { attributes: { type: "checkbox", disabled: "", ...(node.checked ? { checked: "" } : {}) } });
      return { tag: "li", attributes: { class: "compmd-task" }, children: [box, ...children] };
    }
    case "link":
      return linkOrText(inRoot(urlOf(surface, node, "link"), pass), node.title, children, surface.ownSchemes);
    case "image":
      return image(urlOf(surface, node, "image"), node.alt, node.title, surface.ownSchemes);
    case "linkReference": {
      const definition = pass.definitions.get(textOf(node.identifier));
      const url = definition && resolveDestination(definition.url, "link", surface.resolve);
      return definition ? linkOrText(inRoot(url, pass), definition.title, children, surface.ownSchemes) : plain("span");
    }
    case "imageReference": {
      const definition = pass.definitions.get(textOf(node.identifier));
      const url = definition && resolveDestination(definition.url, "image", surface.resolve);
      return definition ? image(url, node.alt, definition.title, surface.ownSchemes) : { tag: "span", attributes: {}, text: textOf(node.alt) };
    }
    case "table":
      return table(node);
    case "math":
      return { tag: "pre", attributes: {}, children: [element("code", { attributes: { class: "language-math math-display" }, text: textOf(node.value) })] };
    case "inlineMath":
      return { tag: "code", attributes: { class: "language-math math-inline" }, text: textOf(node.value) };
    case "footnoteReference": {
      const number = String(pass.footnotes.get(textOf(node.identifier)) ?? "?");
      return { tag: "sup", attributes: {}, children: [element("a", { attributes: { href: `#${pass.ids}fn-${number}`, id: `${pass.ids}fnref-${number}` }, text: number })] };
    }
    case "wikiLink": {
      const label = textOf(node.label ?? node.target);
      const href = surface.wikiLink?.(textOf(node.target));
      const safe = href === undefined ? undefined : safeUrl(href, surface.ownSchemes);
      return safe === undefined ? { tag: "span", attributes: {}, text: label } : { tag: "a", attributes: { href: safe }, text: label };
    }
    case "compmdElement":
    case "compmdHtml": {
      const own = node as unknown as ElementNode;
      // The renderer's own elements' URLs are the page's (a footnote's `#fn-1`); raw HTML's are the document's.
      const attributes = node.type === "compmdHtml" ? htmlAttributes(surface, own.tag, own.attributes ?? {}) : (own.attributes ?? {});
      return { tag: own.tag, attributes, ...(own.text === undefined ? { children: own.children ?? [] } : { text: own.text }) };
    }
    case "componentPending":
      // A use of a component whose pack is on its way (spec §4.5): its fallback, busy, until the pack arrives.
      return { tag: pendingTag(children), attributes: { class: "compmd-pending", "aria-busy": "true" }, children };
    case "definition":
    case "footnoteDefinition":
      // A definition shows where it is used; the page lists footnotes at the end.
      return { tag: "template", attributes: {} };
    default:
      return plain("span");
  }
}

/**
 * A Markdown node as the element its rendering names. A node's rendering can name another element later without its
 * shape changing (audit B2): a reference link is a `<span>` until its definition is written, then an `<a>`; a wiki link
 * a `<span>` until the host answers. The view then puts a new element in its old one's place, its children moved in.
 */
export class ElementView implements View {
  readonly shape: string;
  readonly key: string | undefined;
  #dom: HTMLElement;
  readonly #surface: Surface;
  #attributes: Record<string, string> = {};
  #children: View[] = [];

  constructor(surface: Surface, node: MarkdownNode, pass: Pass, key: string | undefined) {
    this.#surface = surface;
    this.shape = shapeOf(node);
    this.key = key;
    this.#dom = surface.document.createElement(renderingOf(surface, node, pass).tag);
    this.update(node, pass);
  }

  get dom(): HTMLElement {
    return this.#dom;
  }

  update(node: ExpandedNode, pass: Pass): void {
    const rendering = renderingOf(this.#surface, node as MarkdownNode, pass);
    if (rendering.tag !== this.dom.localName) this.#retag(rendering.tag);
    for (const name of Object.keys(this.#attributes)) if (!(name in rendering.attributes)) this.dom.removeAttribute(name);
    for (const [name, value] of Object.entries(rendering.attributes)) if (this.dom.getAttribute(name) !== value) this.dom.setAttribute(name, value);
    this.#attributes = rendering.attributes;
    if (node.type === "heading") pass.heading.level = Number(node.depth);
    if (rendering.text !== undefined) {
      if (this.dom.textContent !== rendering.text) this.dom.textContent = rendering.text;
    } else if (rendering.children) {
      this.#children = patch(this.#surface, this.dom, this.#children, rendering.children, { ...pass, parent: "block" });
    }
  }

  destroy(): void {
    destroyAll(this.#children);
  }

  /** A new element of `tag` in the old one's place, with no attributes yet; its children are patched into it. */
  #retag(tag: string): void {
    const next = this.#surface.document.createElement(tag);
    this.#dom.replaceWith(next);
    this.#dom = next;
    this.#attributes = {};
  }
}

/**
 * A code block that shows as code, `<pre><code class="language-…">` in its frame (`code-frame.ts`), each line an
 * element of its own (`code-lines.ts`): one no code renderer draws, or a code renderer's fallback. With `folds`, a
 * `render=both` block's, its frame folds the code. The caller's highlighter, if any, highlights it in its turn
 * (`highlight-queue.ts`), again only when its text or language changes.
 */
export class CodeBlockView implements View {
  readonly shape: string;
  readonly key: string | undefined;
  readonly dom: HTMLElement;
  readonly #surface: Surface;
  readonly #frame: CodeFrame;
  readonly #code: HTMLElement;
  /** The language and text shown, as one string. */
  #shown: string | undefined;

  constructor(surface: Surface, node: MarkdownNode, key: string | undefined, folds = false) {
    this.#surface = surface;
    this.shape = shapeOf(node);
    this.key = key;
    const pre = surface.document.createElement("pre");
    this.#code = pre.appendChild(surface.document.createElement("code"));
    this.#frame = new CodeFrame(pre, folds);
    this.dom = this.#frame.dom;
    this.update(node);
  }

  update(next: ExpandedNode): void {
    const language = textOf((next as MarkdownNode).lang);
    const code = textOf((next as MarkdownNode).value);
    const shown = `${language}\u0000${code}`;
    if (shown === this.#shown) return;
    this.#shown = shown;
    if (language) this.#code.className = `language-${language}`;
    else this.#code.removeAttribute("class");
    this.#frame.show(language, code);
    drawCodeLines(this.#code, code);
    // The page has drawn once its blocks are highlighted, so a test, printing or a scroll to a link sees them so.
    if (this.#surface.highlight) this.#surface.busy.add(highlightCode(this.#code, code, language, this.#surface.highlight));
  }

  destroy(): void {
    dropHighlight(this.#code);
  }
}

/** Whether `node` is an image: in Markdown, by reference, or in raw HTML. */
export function isImage(node: MarkdownNode): boolean {
  return node.type === "image" || node.type === "imageReference" || (node.type === "compmdHtml" && node.tag === "img");
}

/**
 * An image whose file the caller gives (`SurfaceOptions.images`): its alt text shows until the file comes, and stays
 * when it can't be had. One the reader hasn't allowed the origin of shows its alt text with a button that asks to
 * (spec §15), and asks for its file again once the origin is allowed. One whose file the host says changed asks for it
 * again, fresh, and keeps showing the image it has until the new one is there.
 */
export class ImageView implements View, FileReader {
  readonly shape: string;
  readonly key: string | undefined;
  readonly #surface: Surface;
  readonly #images: ImageSource;
  #dom: HTMLElement;
  #src: string | undefined;
  #alt = "";
  #title: string | undefined;
  #destroyed = false;
  /** The origin its image was refused for, while it shows the button to allow it. */
  #refused: string | undefined;

  constructor(surface: Surface, images: ImageSource, node: MarkdownNode, pass: Pass, key: string | undefined) {
    this.#surface = surface;
    this.#images = images;
    this.shape = shapeOf(node);
    this.key = key;
    this.#dom = this.#altText();
    this.update(node, pass);
  }

  get dom(): Node {
    return this.#dom;
  }

  update(node: ExpandedNode, pass: Pass): void {
    const { attributes, text } = renderingOf(this.#surface, node as MarkdownNode, pass);
    this.#alt = attributes.alt ?? text ?? "";
    this.#title = attributes.title;
    if (attributes.src !== this.#src) {
      this.#src = attributes.src;
      this.#show(this.#altText());
      if (attributes.src !== undefined) this.#load(attributes.src);
    }
    this.#describe();
  }

  destroy(): void {
    this.#destroyed = true;
    this.#surface.refused.remove(this);
    this.#surface.readers.remove(this);
  }

  reads(changes: FileChanges): boolean {
    return this.#src !== undefined && changes.image(this.#src);
  }

  /** Its file changed: asks for it again, fresh, showing the image it has meanwhile. */
  reread(): void {
    if (this.#destroyed || this.#src === undefined) return;
    this.#load(this.#src, true);
  }

  /** Its origin was allowed: asks for its file again. */
  retry(): void {
    if (this.#destroyed || this.#src === undefined) return;
    this.#show(this.#altText());
    this.#describe();
    this.#load(this.#src);
  }

  #altText(): HTMLElement {
    const span = this.#surface.document.createElement("span");
    span.className = "compmd-image-alt";
    this.#refused = undefined;
    this.#surface.refused.remove(this);
    return span;
  }

  #load(src: string, fresh = false): void {
    this.#images(src, fresh).then(
      (shown) => {
        if (this.#destroyed || this.#src !== src || shown === undefined) return;
        if (typeof shown !== "string") {
          this.#refuse(shown.refused);
          return;
        }
        const image = this.#surface.document.createElement("img");
        image.src = shown;
        this.#show(image);
        this.#describe();
        this.#surface.readers.add(this);
      },
      () => undefined,
    );
  }

  /** Its alt text, with a button that asks to see the images of `origin`. */
  #refuse(origin: string): void {
    const document = this.#surface.document;
    const span = this.#altText();
    span.classList.add("compmd-image-refused");
    span.append(document.createElement("span"));
    const button = span.appendChild(document.createElement("button"));
    button.type = "button";
    button.className = "compmd-image-allow";
    button.textContent = `Show images from ${hostOf(origin)}`;
    button.addEventListener("click", () => this.#surface.allowOrigin?.(origin));
    this.#show(span);
    this.#refused = origin;
    this.#surface.refused.add(origin, this);
    this.#describe();
  }

  #show(element: HTMLElement): void {
    this.#dom.replaceWith(element);
    this.#dom = element;
  }

  #describe(): void {
    const dom = this.#dom;
    // A refused image's alt text is in its first child, beside its button.
    const text = this.#refused === undefined ? dom : dom.firstElementChild;
    if (dom.tagName === "IMG") dom.setAttribute("alt", this.#alt);
    else if (text && text.textContent !== this.#alt) text.textContent = this.#alt;
    if (this.#title) dom.title = this.#title;
    else dom.removeAttribute("title");
  }
}

/** A code block or math that the caller's renderer draws; if it throws, the source shows instead. */
export class CallbackView implements View {
  readonly shape: string;
  readonly key: string | undefined;
  readonly dom: HTMLElement;
  readonly #surface: Surface;
  #source: string | undefined;

  constructor(surface: Surface, node: MarkdownNode, key: string | undefined) {
    this.#surface = surface;
    this.shape = shapeOf(node);
    this.key = key;
    const inline = node.type === "inlineMath";
    this.dom = surface.document.createElement(inline ? "span" : "div");
    this.dom.className = node.type === "code" ? `compmd-code language-${textOf(node.lang)}` : `compmd-math ${inline ? "math-inline" : "math-display"}`;
    this.update(node);
  }

  update(next: ExpandedNode): void {
    const node = next as MarkdownNode;
    const source = textOf(node.value);
    if (source === this.#source) return;
    this.#source = source;
    this.dom.replaceChildren();
    try {
      if (node.type === "code") lookupOwnEntry(this.#surface.code, textOf(node.lang))?.(source, this.dom);
      else this.#surface.math?.(source, { display: node.type === "math" }, this.dom);
    } catch {
      this.dom.replaceChildren(this.#surface.document.createTextNode(source));
    }
  }

  destroy(): void {
    return undefined;
  }
}
