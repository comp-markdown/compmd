// The expanded tree (spec §12.3), the renderer's whole input, as JSON holds it (§12.4).

/** A place in the document: lines and columns 1-based, the offset 0-based; columns and offsets count code points. */
export interface Point {
  line: number;
  column: number;
  offset?: number;
}

/** The range of the processed document that made a node, and how many nodes before it in its list have that range. */
export interface Origin {
  start: Point;
  end: Point;
  occurrence: number;
}

/** An evaluated param. One bound to an input names it in `input`, and `value` is the input's current value. */
export interface ExpandedParam {
  key: string;
  breakpoint: string | null;
  value: unknown;
  input?: string;
  /** A `file` or `url` param's mark (spec §12.3): its `value` is a destination, resolved as a link's. */
  destination?: "file" | "url";
  /** A pack's file, its `value` its place (spec §12.3). */
  pack?: boolean;
  /** The media types and extensions a `file` param takes (spec §7.3). */
  accept?: string[];
  /** `false` for a `file` param whose component gets the file's details only (spec §7.3). */
  read?: boolean;
  /** `true` for a writable `file` param: its file is the use's state file, which the component saves to (spec §7.3, §7.4). */
  write?: boolean;
}

/** A template slot's element, with the slot content expanded for it (spec §7.5). */
export interface ExpandedInstance {
  value: unknown;
  children: ExpandedNode[];
}

/** A named slot of a component. */
export interface ExpandedSlot {
  type: "componentSlot";
  name: string;
  children: ExpandedNode[];
  instances?: ExpandedInstance[];
  origin?: Origin;
}

/** A component the renderer renders itself: `box`, an input component or a host-language component. */
export interface ExpandedComponent {
  type: "componentContainer" | "componentLeaf" | "componentInline";
  name: string;
  params: ExpandedParam[];
  /** A container's default slot. */
  children?: ExpandedNode[];
  /** A container's default slot when it is a template slot. */
  instances?: ExpandedInstance[];
  slots?: ExpandedSlot[];
  /** A leaf's or an inline component's fallback (inline content). */
  fallback?: ExpandedNode[];
  origin?: Origin;
}

/** Any mdast node (https://github.com/syntax-tree/mdast), with CompMD's additions (spec §2.3, §12.2). */
export interface MarkdownNode {
  type: string;
  children?: ExpandedNode[];
  origin?: Origin;
  [field: string]: unknown;
}

/** A use of a component whose pack is pending (spec §4.5): the fallback it renders meanwhile, as `children`. */
export interface ExpandedPending extends MarkdownNode {
  type: "componentPending";
  name: string;
  /** The pending pack, as the import names it. */
  pack: string;
  children: ExpandedNode[];
}

/** A node in a list of blocks or inline content. (Named slots are only ever in a component's `slots`.) */
export type ExpandedNode = ExpandedComponent | MarkdownNode;

/** A code block; one a code renderer renders (spec §7.7) names it in `component`, with its params, and has its `alt`. */
export interface ExpandedCode extends MarkdownNode {
  type: "code";
  lang: string | null;
  meta: string | null;
  value: string;
  component?: { name: string; params: ExpandedParam[] };
  alt?: string;
  /** What a rendered block or an example shows (spec §7.7, §7.8); a `source` block has no `component`. */
  render?: "output" | "source" | "both";
  /** An example's box params (spec §7.8). */
  params?: ExpandedParam[];
  /** An example's expanded root (spec §7.8, §12.3). */
  document?: ExpandedRoot;
}

/**
 * A use of a component, as a sandbox's frame renders it: an invocation, or a code block a code renderer renders, whose
 * `alt` and code are its fallback (spec §7.7).
 */
export type ExpandedUse = ExpandedComponent | ExpandedCode;

/** The leaf of the code renderer that renders `node`, a code block, as it is mounted; `undefined` when none does. */
export function rendererOf(node: ExpandedNode): ExpandedComponent | undefined {
  if (node.type !== "code") return undefined;
  const { component, origin } = node as ExpandedCode;
  if (!component) return undefined;
  return { type: "componentLeaf", name: component.name, params: component.params, ...(origin ? { origin } : {}) };
}

/** One of the document's inputs, as the root lists it. */
export interface ExpandedInput {
  type: string;
  members?: string[];
  value: unknown;
}

export interface ExpandedRoot {
  type: "root";
  children: ExpandedNode[];
  inputs?: Record<string, ExpandedInput>;
  /** An example's number among the document's examples (spec §7.8), which its components are found by. */
  example?: number;
  /** The document's `md.lang`, when it writes one (spec §2.1, §12.3). */
  lang?: string;
  /** The document's direction, when it writes `md.dir` or `md.lang`. */
  dir?: "ltr" | "rtl" | "auto";
  /** The fonts of the document's own its params name (spec §9.4, §12.3). */
  fonts?: ExpandedFont[];
  /**
   * When a tool asked for definitions' examples (spec §7.3, §12.3), those of each component the document uses that
   * another document defines, by the name it uses: each example's source and its expanded root.
   */
  componentExamples?: Record<string, ComponentExample[]>;
}

/** An example of a component another document defines (spec §7.3): its source, and what it expands to. */
export interface ComponentExample {
  source: string;
  document: ExpandedRoot;
}

/** A font of a document's own, as the expanded tree's root lists it (spec §12.3): `font-family` names it by `family`. */
export interface ExpandedFont {
  family: string;
  /** The type token that shows while it loads, or where it can't. */
  fallback: "body" | "heading" | "mono";
  files: ExpandedFontFile[];
}

/** A file of a font: a URL relative to the document, or a pack's file by its place (`pack`). */
export interface ExpandedFontFile {
  url: string;
  pack?: boolean;
  weight: "normal" | "bold";
  style: "normal" | "italic";
}

/** An edit in code points (spec §10.5): the text's `start..end` became `text`. */
export interface TextEdit {
  start: number;
  end: number;
  text: string;
}

/**
 * What a change did to the expanded tree, as a processor that keeps a document open gives it: the root's nodes
 * `from..to` became `nodes`, and every node after them moved by `lines` lines and `offset` code points, which their
 * origins don't show.
 */
export interface Splice {
  from: number;
  /** The end of the nodes replaced, in the tree before the change. */
  to: number;
  nodes: ExpandedNode[];
  lines: number;
  offset: number;
  /** The root's inputs after the change. */
  inputs?: Record<string, ExpandedInput>;
  /** The root's fonts after the change. */
  fonts?: ExpandedFont[];
  /** The edit that made it; absent when the text didn't change (opening, data loaded again). */
  edit?: TextEdit;
}

/** A tree field as text: a string, number or boolean as written, anything else (absent, null) empty. */
export function textOf(value: unknown): string {
  return typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : "";
}

const COMPONENT_TYPES = new Set(["componentContainer", "componentLeaf", "componentInline"]);

export function isComponent(node: ExpandedNode): node is ExpandedComponent {
  return COMPONENT_TYPES.has(node.type);
}

/** A node's blocks in source order: its children, then each slot's, every template instance's included. */
export function contentOf(node: ExpandedNode): ExpandedNode[] {
  const own = node as { children?: ExpandedNode[]; instances?: ExpandedInstance[]; slots?: ExpandedSlot[] };
  const slot = (content: { children?: ExpandedNode[]; instances?: ExpandedInstance[] }) => [
    ...(content.children ?? []),
    ...(content.instances ?? []).flatMap((instance) => instance.children),
  ];
  return [...slot(own), ...(own.slots ?? []).flatMap(slot)];
}

/** Calls `visit` for every node of `nodes`, depth first, a leaf's fallback included. */
export function walk(nodes: readonly ExpandedNode[], visit: (node: ExpandedNode) => void): void {
  for (const node of nodes) {
    visit(node);
    walk(contentOf(node), visit);
    const fallback = (node as { fallback?: ExpandedNode[] }).fallback;
    if (fallback) walk(fallback, visit);
  }
}
