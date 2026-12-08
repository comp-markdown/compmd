import { describe, expect, it } from "vitest";
import { FileReaders, type FileChanges, type FileReader } from "./file-readers.ts";

/** A reader of the image `src`, which counts its rereads and may stop reading as it rereads. */
function readerOf(src: string, onReread: () => void = () => undefined) {
  const reader = {
    rereads: 0,
    reads: (changes: FileChanges) => changes.image(src),
    reread: () => {
      reader.rereads += 1;
      onReread();
    },
  } satisfies FileReader & { rereads: number };
  return reader;
}

const images = (...changed: string[]): FileChanges => ({ file: () => false, image: (src) => changed.includes(src) });

describe("FileReaders", () => {
  it("has the readers of what changed read again, and no others, until removed", () => {
    const readers = new FileReaders();
    const beds = readerOf("./beds.jpg");
    const shed = readerOf("./shed.jpg");
    readers.add(beds);
    readers.add(shed);
    readers.changed(images("./beds.jpg"));
    expect([beds.rereads, shed.rereads]).toEqual([1, 0]);
    readers.remove(beds);
    readers.changed(images("./beds.jpg", "./shed.jpg"));
    expect([beds.rereads, shed.rereads]).toEqual([1, 1]);
  });

  it("goes through every reader when one removes itself as it reads again", () => {
    const readers = new FileReaders();
    const first: FileReader = readerOf("./a.png", () => {
      readers.remove(first);
    });
    const second = readerOf("./a.png");
    readers.add(first);
    readers.add(second);
    readers.changed(images("./a.png"));
    expect(second.rereads).toBe(1);
  });
});
