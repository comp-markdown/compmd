// Semantic tokens as LSP encodes them (relative line and character, length, type, modifiers, five numbers a token),
// and the server's tokens with a block's tokens put in their place.

/** A token at its absolute place. */
export interface Token {
  line: number;
  character: number;
  length: number;
  type: number;
  modifiers: number;
}

/** A block's lines, from `start` to `end`, both included. */
export interface Lines {
  start: number;
  end: number;
}

/** `data`, LSP's encoding, as tokens at their absolute places. */
export function decode(data: ArrayLike<number>): Token[] {
  const tokens: Token[] = [];
  let line = 0;
  let character = 0;
  for (let i = 0; i + 4 < data.length; i += 5) {
    line += data[i];
    character = data[i] === 0 ? character + data[i + 1] : data[i + 1];
    tokens.push({ line, character, length: data[i + 2], type: data[i + 3], modifiers: data[i + 4] });
  }
  return tokens;
}

/** `tokens`, in the order of their places, in LSP's encoding. */
export function encode(tokens: readonly Token[]): Uint32Array {
  const sorted = [...tokens].sort((a, b) => a.line - b.line || a.character - b.character);
  const data = new Uint32Array(sorted.length * 5);
  let line = 0;
  let character = 0;
  sorted.forEach((token, i) => {
    data.set([token.line - line, token.line === line ? token.character - character : token.character, token.length, token.type, token.modifiers], i * 5);
    line = token.line;
    character = token.character;
  });
  return data;
}

/** The server's `tokens`, with those on a block's lines replaced by the block's own `blockTokens`. */
export function withBlocks(tokens: readonly Token[], blocks: readonly Lines[], blockTokens: readonly Token[]): Token[] {
  const inBlock = (token: Token) => blocks.some((block) => token.line >= block.start && token.line <= block.end);
  return [...tokens.filter((token) => !inBlock(token)), ...blockTokens];
}
