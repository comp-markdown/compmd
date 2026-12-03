-- CompMD's entries in nvim-treesitter's `lua/nvim-treesitter/parsers.lua` (upstream): the three grammars of
-- comp-markdown/compmd-grammars, each from its folder, at the revision of a release. nvim-treesitter keeps their
-- queries in `runtime/queries/<grammar>/`: the grammar repository's `queries/` folders, whose captures are
-- nvim-treesitter's own names already. The revision is the grammars' release v0.3.0.
return {
  compmd = {
    install_info = {
      url = 'https://github.com/comp-markdown/compmd-grammars',
      location = 'tree-sitter/compmd',
      revision = 'db7f57fa96950d7d5883746d2b8ba634fa28b3d0',
    },
    maintainers = { '@hakanserce' },
    requires = { 'compmd_inline', 'cel' },
    tier = 2,
  },
  compmd_inline = {
    install_info = {
      url = 'https://github.com/comp-markdown/compmd-grammars',
      location = 'tree-sitter/compmd-inline',
      revision = 'db7f57fa96950d7d5883746d2b8ba634fa28b3d0',
    },
    maintainers = { '@hakanserce' },
    readme_note = 'used by compmd',
    tier = 2,
  },
  cel = {
    install_info = {
      url = 'https://github.com/comp-markdown/compmd-grammars',
      location = 'tree-sitter/cel',
      revision = 'db7f57fa96950d7d5883746d2b8ba634fa28b3d0',
    },
    maintainers = { '@hakanserce' },
    readme_note = "CompMD's expressions",
    tier = 2,
  },
}
