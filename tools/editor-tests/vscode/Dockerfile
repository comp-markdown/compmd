# VS Code and VSCodium, each from its own apt repository, as their install pages say (2026-12-14):
# code.visualstudio.com/docs/setup/linux and vscodium.com. The extension isn't in the image: the test installs it, from
# the Marketplace in VS Code and from Open VSX in VSCodium.
FROM compmd-editor-test-base

USER root
RUN curl -fsSL https://packages.microsoft.com/keys/microsoft.asc | gpg --dearmor -o /usr/share/keyrings/microsoft.gpg \
 && printf 'Types: deb\nURIs: https://packages.microsoft.com/repos/code\nSuites: stable\nComponents: main\nArchitectures: amd64\nSigned-By: /usr/share/keyrings/microsoft.gpg\n' \
      > /etc/apt/sources.list.d/vscode.sources \
 && curl -fsSL https://gitlab.com/paulcarroty/vscodium-deb-rpm-repo/raw/master/pub.gpg | gpg --dearmor -o /usr/share/keyrings/vscodium-archive-keyring.gpg \
 && printf 'Types: deb\nURIs: https://download.vscodium.com/debs\nSuites: vscodium\nComponents: main\nArchitectures: amd64\nSigned-By: /usr/share/keyrings/vscodium-archive-keyring.gpg\n' \
      > /etc/apt/sources.list.d/vscodium.sources \
 && apt-get update \
 && apt-get install -y --no-install-recommends code codium \
 && rm -rf /var/lib/apt/lists/*
USER writer

# Settings for typing with xdotool (README.md, decision 7): no auto-indent, auto-closing or Enter taking a suggestion,
# which would change the text typed; no AI panel, telemetry or update over the editor.
COPY --chown=writer settings.json /home/writer/.config/Code/User/settings.json
COPY --chown=writer settings.json /home/writer/.config/VSCodium/User/settings.json
