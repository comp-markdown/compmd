# Helix's release (25.07.1, checked against the SHA-256 GitHub publishes for it), and the drafts of editors/helix as
# its README's *Until then* says: the entry in ~/.config/helix/languages.toml, the queries in
# ~/.config/helix/runtime/queries/. Built with editors/helix as its context (build.sh). The grammars are fetched and
# built by the test (`hx --grammar fetch`, `hx --grammar build`). The test's own config.toml comes from the build
# context `harness`, this folder.
FROM compmd-editor-test-base

ARG HELIX=25.07.1
ARG HELIX_SHA256=3f08e63ecd388fff657ad39722f88bb03dcf326f1f2da2700d99e1dc40ab2e8b

RUN curl -fsSL -o /tmp/helix.tar.xz "https://github.com/helix-editor/helix/releases/download/${HELIX}/helix-${HELIX}-x86_64-linux.tar.xz" \
 && echo "${HELIX_SHA256}  /tmp/helix.tar.xz" | sha256sum -c - \
 && mkdir -p /home/writer/.local/helix \
 && tar -xJf /tmp/helix.tar.xz -C /home/writer/.local/helix --strip-components=1 \
 && ln -s /home/writer/.local/helix/hx /home/writer/.local/bin/hx \
 && rm /tmp/helix.tar.xz

COPY --chown=writer languages.toml /home/writer/.config/helix/languages.toml
COPY --chown=writer queries /home/writer/.config/helix/runtime/queries
COPY --chown=writer --from=harness config.toml /home/writer/.config/helix/config.toml
