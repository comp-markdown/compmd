import { afterEach, describe, expect, it } from "vitest";
import type { Mount, Params } from "./contract.ts";
import type { FileAnswer, FileParam, FileSource } from "./file-params.ts";
import type { ImageSource } from "./images.ts";
import { createPage } from "./page.ts";
import type { ExpandedNode, ExpandedRoot } from "./tree.ts";

const image = (url: string, alt: string): ExpandedNode => ({ type: "image", url, alt });
const tab = (src: string): ExpandedNode => ({
  type: "componentLeaf",
  name: "tab",
  params: [{ key: "src", breakpoint: null, value: src, destination: "file" }],
  fallback: [{ type: "text", value: "A tab" }],
});
const tree = (...children: ExpandedNode[]): ExpandedRoot => ({ type: "root", children: [{ type: "paragraph", children: children.filter((node) => node.type === "image") }, ...children.filter((node) => node.type !== "image")] });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

let root = document.createElement("main");
afterEach(() => {
  root.remove();
});

/**
 * A page whose images and files come in versions, each ask giving the version as it is now, and whose `tab`
 * component records the params it mounts and updates with; what each source was asked, with `fresh`.
 */
function page() {
  root = document.body.appendChild(document.createElement("main"));
  let version = 1;
  const askedImages: [string, boolean][] = [];
  const askedFiles: string[] = [];
  const images: ImageSource = (src, fresh = false) => {
    askedImages.push([src, fresh]);
    return Promise.resolve(`blob:${src}#${String(version)}`);
  };
  const files: FileSource = (param: FileParam) => {
    askedFiles.push(param.url);
    return Promise.resolve<FileAnswer>(new File([String(version)], param.url));
  };
  const drawn: Params[] = [];
  const mount: Mount = (target, context) => {
    drawn.push(context.params);
    target.textContent = "drawn";
    return {
      update: (params) => {
        drawn.push(params);
      },
    };
  };
  const shown = createPage(root, { images, files, components: { tab: mount } });
  return {
    shown,
    askedImages,
    askedFiles,
    drawn,
    change: () => {
      version += 1;
    },
  };
}

describe("files that changed", () => {
  it("are asked for again, fresh, by the images that show them, which keep their image meanwhile", async () => {
    const { shown, askedImages, change } = page();
    shown.render(tree(image("./beds.jpg", "The beds"), image("./shed.jpg", "The shed")));
    await settle();
    change();
    shown.filesChanged({ file: () => false, image: (src) => src === "./beds.jpg" });
    expect(root.querySelector("img")?.getAttribute("src")).toBe("blob:./beds.jpg#1");
    await settle();
    expect([...root.querySelectorAll("img")].map((img) => img.getAttribute("src"))).toEqual(["blob:./beds.jpg#2", "blob:./shed.jpg#1"]);
    expect(askedImages).toEqual([
      ["./beds.jpg", false],
      ["./shed.jpg", false],
      ["./beds.jpg", true],
    ]);
  });

  it("are asked for again by the uses that read them, which update with the new file", async () => {
    const { shown, askedFiles, drawn, change } = page();
    shown.render(tree(tab("./intro.gp"), tab("./solo.gp")));
    await shown.drawn();
    change();
    shown.filesChanged({ file: (param) => param.url === "./intro.gp", image: () => false });
    // What it drew stays until the new file is there.
    expect(root.textContent).toBe("drawndrawn");
    await settle();
    expect(askedFiles).toEqual(["./intro.gp", "./solo.gp", "./intro.gp"]);
    const latest = drawn.at(-1)?.["src"];
    expect(latest instanceof File ? await latest.text() : latest).toBe("2");
  });

  it("aren't asked for by a page that no longer shows them", async () => {
    const { shown, askedImages, askedFiles } = page();
    shown.render(tree(image("./beds.jpg", "The beds"), tab("./intro.gp")));
    await shown.drawn();
    shown.render(tree());
    shown.filesChanged({ file: () => true, image: () => true });
    await settle();
    expect(askedImages).toHaveLength(1);
    expect(askedFiles).toHaveLength(1);
  });
});
