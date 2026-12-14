-- CompMD's entries in nvim-treesitter's `lua/nvim-treesitter/parsers.lua` (upstream): the three grammars of
-- comp-markdown/compmd-grammars, each from its folder, at the revision of a release. nvim-treesitter keeps their
-- queries in `runtime/queries/<grammar>/`: the grammar repository's `queries/` folders, whose captures are
-- nvim-treesitter's own names already. The revision is the grammars' release v1.0.0.
return {
  compmd = {
    install_info = {
      url = 'https://github.com/comp-markdown/compmd-grammars',
      location = 'tree-sitter/compmd',
      revision = 'e3872e4f7742cc79335f972fc3e532bc0564e044',
    },
    maintainers = { '@hakanserce' },
    requires = { 'compmd_inline', 'cel' },
    tier = 2,
  },
  compmd_inline = {
    install_info = {
      url = 'https://github.com/comp-markdown/compmd-grammars',
      location = 'tree-sitter/compmd-inline',
      revision = 'e3872e4f7742cc79335f972fc3e532bc0564e044',
    },
    maintainers = { '@hakanserce' },
    readme_note = 'used by compmd',
    tier = 2,
  },
  cel = {
    install_info = {
      url = 'https://github.com/comp-markdown/compmd-grammars',
      location = 'tree-sitter/cel',
      revision = 'e3872e4f7742cc79335f972fc3e532bc0564e044',
    },
    maintainers = { '@hakanserce' },
    readme_note = "CompMD's expressions",
    tier = 2,
  },
}
