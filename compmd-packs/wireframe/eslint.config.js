import { lintConfig } from "../../eslint.shared.js";

// The tree-sitter grammar's source is the tree-sitter CLI's input, in its own DSL, with what it generates.
export default lintConfig(import.meta.dirname, ["grammars/tree-sitter-wireframe"]);
