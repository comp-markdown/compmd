; The grammar's injections (compmd-grammars' syntax/injections.json), with Zed's language names.

([
  (inline)
  (pipe_table_cell)
] @injection.content
  (#set! injection.language "compmd-inline"))

((minus_metadata) @injection.content
  (#set! injection.language "yaml"))

((plus_metadata) @injection.content
  (#set! injection.language "toml"))

((expression_code) @injection.content
  (#set! injection.language "cel"))

((json) @injection.content
  (#set! injection.language "json"))

((definition_signature) @injection.content
  (#set! injection.language "yaml"))

((definition_body) @injection.content
  (#set! injection.language "compmd"))

((function_body) @injection.content
  (#set! injection.language "cel"))

(fenced_code_block
  (info_string
    (language) @injection.language)
  (code_fence_content) @injection.content)

((html_block) @injection.content
  (#set! injection.language "html")
  (#set! injection.combined))
