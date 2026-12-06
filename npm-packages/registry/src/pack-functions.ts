// A pack's functions (spec §7.9), as the index gives them (the registry companion, sections 6.3 and 6.4) and as a
// reader calls them: after the pack's namespace, `qrCode.wifiEscape(text: string) → string`.

/** A function's param or result type, as the parse tree writes it (spec §12.1). */
export type FunctionType = string | { enum: string[] } | { input: FunctionType } | { list: FunctionType } | { map: FunctionType };

/** A function's declared param, as the parse tree writes it. */
export interface FunctionParam {
  name: string;
  type: FunctionType;
  optional: boolean;
  default: { kind: string; value: unknown } | null;
  doc: string | null;
}

/** A function an entry describes (section 6.4): its header as the parse tree writes it. */
export interface EntryFunction {
  name: string;
  signature: {
    params: FunctionParam[];
    /** `null` when its header names none: it returns `dyn`. */
    returns: FunctionType | null;
    doc: string | null;
  };
}

/** A function as `packs.json` summarises it (section 6.3). */
export interface FunctionSummary {
  name: string;
  /** The first line of its `doc`. */
  summary?: string;
}

/**
 * The namespace a pack's functions are called with (spec §7.9): its name after its scope, in lower camel case, each
 * `-`, `.` or `_` and the letter after it that letter in capitals.
 *
 * @example
 * namespaceOf("@comp-markdown/qr-code"); // "qrCode"
 */
export function namespaceOf(pack: string): string {
  const name = pack.slice(pack.indexOf("/") + 1);
  return name.replace(/[-._](\p{L})/gu, (_, letter: string) => letter.toUpperCase());
}

/** A type as a function's header writes it: `string`, `list<number>`, `a | b`. */
export function writtenType(type: FunctionType): string {
  if (typeof type === "string") return type;
  if ("enum" in type) return type.enum.join(" | ");
  if ("input" in type) return `input<${writtenType(type.input)}>`;
  if ("list" in type) return `list<${writtenType(type.list)}>`;
  return `map<${writtenType(type.map)}>`;
}

/**
 * A function as a reader calls it, with its types: its namespace, its params and what it returns.
 *
 * @example
 * writtenCall("qrCode", wifiEscape); // "qrCode.wifiEscape(text: string) → string"
 */
export function writtenCall(namespace: string, { name, signature }: EntryFunction): string {
  const params = signature.params.map((param) => `${param.name}: ${writtenType(param.type)}${param.optional ? "?" : ""}`);
  return `${namespace}.${name}(${params.join(", ")}) → ${signature.returns === null ? "dyn" : writtenType(signature.returns)}`;
}
