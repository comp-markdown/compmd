// The guides' tests open browsers: they're held to the browser tests' rules (`eslint.browser-tests.js`), with their
// types. The chapters' examples are what readers copy, checked by their own tests, not linted here.
import tseslint from "typescript-eslint";
import { browserTestRules } from "../eslint.browser-tests.js";

export default tseslint.config(
  { ignores: ["developers", "authors", "test/.out"] },
  { files: ["test/**/*.ts"], languageOptions: { parser: tseslint.parser, parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } } },
  browserTestRules(["test/**/*.ts"]),
);
