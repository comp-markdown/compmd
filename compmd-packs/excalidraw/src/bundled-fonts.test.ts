// The fonts Excalidraw asks for, given from the bundled files' bytes; the reader's own fonts for those not bundled;
// and the interface's font taken out of Excalidraw's stylesheet and added from its bytes.
import { describe, expect, it, vi } from "vitest";

/** The faces made, as the frame's `FontFace` would be asked: a stand-in, as happy-dom has none to extend. */
class RecordedFace {
  constructor(
    readonly family: string,
    readonly source: string | ArrayBuffer,
    readonly descriptors?: FontFaceDescriptors,
  ) {}
}
vi.stubGlobal("FontFace", RecordedFace);

const { addInterfaceFont, bundledSource, withoutInterfaceFont } = await import("./bundled-fonts.ts");

const ESM_SH = "https://esm.sh/@excalidraw/excalidraw@0.18.1/dist/prod/";

describe("bundledSource", () => {
  it("gives a bundled font file's bytes for any address of it", () => {
    const virgil = bundledSource("Virgil", `url(${ESM_SH}fonts/Virgil/Virgil-Regular.woff2) format('woff2')`);
    expect(virgil).toBeInstanceOf(ArrayBuffer);
    // A WOFF2 file starts with its signature, "wOF2".
    expect(String.fromCharCode(...new Uint8Array(virgil as ArrayBuffer, 0, 4))).toBe("wOF2");
  });

  it("gives the reader's own font for a font file not bundled, so nothing is fetched", () => {
    expect(bundledSource("Xiaolai", `url(${ESM_SH}fonts/Xiaolai/Xiaolai-Regular-1.woff2) format('woff2')`)).toBe('local("Xiaolai")');
    expect(bundledSource("Liberation Sans", `url(${ESM_SH}fonts/Liberation/LiberationSans-Regular.woff2) format('woff2')`)).toBe('local("Liberation Sans")');
  });

  it("leaves any other source as it is", () => {
    expect(bundledSource("Lora", "local(Lora)")).toBe("local(Lora)");
  });
});

describe("the frame's FontFace", () => {
  it("makes Excalidraw's faces from the bundled bytes, and others as they ask", () => {
    const excalifont = new FontFace("Excalifont", `url(${ESM_SH}fonts/Excalifont/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2)`) as unknown as RecordedFace;
    expect(excalifont.source).toBeInstanceOf(ArrayBuffer);
    expect((new FontFace("Lora", "local(Lora)") as unknown as RecordedFace).source).toBe("local(Lora)");
  });
});

describe("withoutInterfaceFont and addInterfaceFont", () => {
  it("takes the interface font's rules out of the stylesheet, and adds its four weights from their bytes", () => {
    const css = ".a{color:red}@font-face{font-family:Assistant;src:url(data:font/woff2;base64,AA==) format(\"woff2\");font-weight:400}.b{}";
    expect(withoutInterfaceFont(css)).toBe(".a{color:red}.b{}");
    const added: RecordedFace[] = [];
    addInterfaceFont({ add: (face: RecordedFace) => added.push(face) } as unknown as FontFaceSet, RecordedFace as unknown as typeof FontFace);
    expect(added.map((face) => [face.family, face.descriptors?.weight, face.source instanceof ArrayBuffer])).toEqual([
      ["Assistant", "400", true],
      ["Assistant", "500", true],
      ["Assistant", "600", true],
      ["Assistant", "700", true],
    ]);
  });
});
