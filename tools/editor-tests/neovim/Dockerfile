# Neovim's release (v0.13.0) and the tree-sitter CLI's (v0.27.3), which nvim-treesitter's `main` branch builds the
# grammars with, each checked against the SHA-256 GitHub publishes for it. The plugins aren't in the image: the test
# writes the init.lua the plugin's README gives (`vim.pack.add`), and Neovim installs them.
FROM compmd-editor-test-base

ARG NVIM=v0.13.0
ARG NVIM_SHA256=c5729f72f4e1928b5a986237f6b9e0751471724734389c3d6110dab857a805a0
ARG TREE_SITTER=v0.27.3
ARG TREE_SITTER_SHA256=7e2749220beb2aa6cfdde777b71539bd6dfbbcaf6ad5ecf5c2fe19eeeabb2c6e

RUN curl -fsSL -o /tmp/nvim.tar.gz "https://github.com/neovim/neovim/releases/download/${NVIM}/nvim-linux-x86_64.tar.gz" \
 && echo "${NVIM_SHA256}  /tmp/nvim.tar.gz" | sha256sum -c - \
 && tar -xzf /tmp/nvim.tar.gz -C /home/writer/.local --strip-components=1 \
 && rm /tmp/nvim.tar.gz \
 && curl -fsSL -o /tmp/tree-sitter.gz "https://github.com/tree-sitter/tree-sitter/releases/download/${TREE_SITTER}/tree-sitter-linux-x64.gz" \
 && echo "${TREE_SITTER_SHA256}  /tmp/tree-sitter.gz" | sha256sum -c - \
 && gunzip -c /tmp/tree-sitter.gz > /home/writer/.local/bin/tree-sitter \
 && chmod 755 /home/writer/.local/bin/tree-sitter \
 && rm /tmp/tree-sitter.gz

COPY --chown=writer editor-test.lua /home/writer/.config/nvim/plugin/editor-test.lua
COPY --chown=writer lazyvim /home/writer/lazyvim
