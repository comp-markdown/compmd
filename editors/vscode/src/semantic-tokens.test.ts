import { describe, expect, it } from "vitest";
import { decode, encode, withBlocks, type Token } from "./semantic-tokens.ts";

const token = (line: number, character: number, length: number, type: number): Token => ({ line, character, length, type, modifiers: 0 });

describe("semantic tokens", () => {
  it("decodes LSP's relative numbers to places, and encodes them back", () => {
    const data = [0, 2, 3, 1, 0, 0, 5, 1, 2, 0, 2, 4, 6, 0, 0];
    const tokens = decode(data);
    expect(tokens).toEqual([token(0, 2, 3, 1), token(0, 7, 1, 2), token(2, 4, 6, 0)]);
    expect([...encode(tokens)]).toEqual(data);
  });

  it("replaces the server's tokens on a block's lines with the block's, in order", () => {
    const server = [token(0, 0, 3, 1), token(4, 0, 2, 1), token(9, 1, 2, 1)];
    const merged = withBlocks(server, [{ start: 3, end: 5 }], [token(4, 2, 5, 7), token(3, 0, 4, 7)]);
    expect(decode(encode(merged))).toEqual([token(0, 0, 3, 1), token(3, 0, 4, 7), token(4, 2, 5, 7), token(9, 1, 2, 1)]);
  });
});
