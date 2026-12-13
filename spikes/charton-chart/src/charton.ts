// `charton`: a ```charton block, charton's JSON spec, drawn as SVG by charton compiled to WebAssembly (draw/), at its
// box's size, and again when the box changes size. CMD-664's spike: not a pack to release.
import { component, fillBox } from "@compmd/pack/component";
import wasmBase64 from "./charton-wasm.ts";

export interface Params {
  code: string;
}

interface Exports {
  memory: WebAssembly.Memory;
  alloc: (len: number) => number;
  draw: (ptr: number, len: number, width: number, height: number) => number;
  output_ptr: () => number;
  output_len: () => number;
}

const bytesOf = (base64: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));

/** charton, compiled once per frame. */
let charton: Promise<Exports> | undefined;
const load = (): Promise<Exports> => (charton ??= WebAssembly.instantiate(bytesOf(wasmBase64)).then(({ instance }) => instance.exports as unknown as Exports));

/** The SVG markup of `spec` at `width` by `height` pixels; throws charton's problems with it. */
function svgOf(exports: Exports, spec: string, width: number, height: number): string {
  const bytes = new TextEncoder().encode(spec);
  const ptr = exports.alloc(bytes.length);
  new Uint8Array(exports.memory.buffer, ptr, bytes.length).set(bytes);
  const status = exports.draw(ptr, bytes.length, width, height);
  const text = new TextDecoder().decode(new Uint8Array(exports.memory.buffer, exports.output_ptr(), exports.output_len()));
  if (status !== 0) throw new Error(`charton couldn't draw this chart: ${text}`);
  return text;
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export default component<Params>((target, context) => {
  const box = fillBox(target.ownerDocument.createElement("div"));
  box.setAttribute("role", "img");
  box.setAttribute("aria-label", context.fallback.text);
  target.append(box);
  let params = context.params;
  let drawnAt = "";
  const draw = async () => {
    const width = box.clientWidth < 60 ? 500 : box.clientWidth;
    const height = box.clientHeight < 60 ? 400 : box.clientHeight;
    drawnAt = `${String(box.clientWidth)}x${String(box.clientHeight)}`;
    try {
      const template = target.ownerDocument.createElement("template");
      template.innerHTML = svgOf(await load(), params.code, width, height);
      box.replaceChildren(template.content);
      if (box.parentNode !== target) target.replaceChildren(box);
    } catch (error) {
      context.fail(messageOf(error));
    }
  };
  context.busy(draw());
  const resized = new ResizeObserver(() => {
    if (`${String(box.clientWidth)}x${String(box.clientHeight)}` !== drawnAt && box.clientWidth > 0) void draw();
  });
  resized.observe(box);
  return {
    update: (next) => {
      params = next;
      void draw();
    },
    destroy: () => {
      resized.disconnect();
      target.replaceChildren();
    },
  };
});
