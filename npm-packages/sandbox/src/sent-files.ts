// The file params a parent sent a frame, which alone it answers or offers (docs/files-in-the-sandbox.md, decisions 5,
// 6 and 9): code in the frame may ask about any file, by any param.

import { fileSources } from "@compmd/render";
import { fileKeyOf } from "./protocol/messages.ts";
import { SentNodes } from "./sent-nodes.ts";

/**
 * The file params of the trees and splices a parent sent its page frame, by `fileKeyOf`.
 *
 * @example
 * const sent = sentFiles();
 * sent.rendered(tree.children);
 * sent.has(fileKeyOf(param)); // whether `param` is one of them, as the tree has it
 */
export const sentFiles = (): SentNodes<string> => new SentNodes((nodes) => fileSources(nodes).map(fileKeyOf));
