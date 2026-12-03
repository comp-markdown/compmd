; The inline grammar's injections (compmd-grammars' syntax/injections.json), with Zed's language names.

((expression_code) @injection.content
  (#set! injection.language "cel"))

((json) @injection.content
  (#set! injection.language "json"))

((html_tag) @injection.content
  (#set! injection.language "html"))

((latex_content) @injection.content
  (#set! injection.language "latex"))
