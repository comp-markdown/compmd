# Zed's release for Linux (v1.32.0, its SHA-256 the one GitHub publishes for the asset), with Mesa's software Vulkan,
# since the container has no GPU, and Rust with the `wasm32-wasip2` target, which the extension's README asks for to
# build it as a dev extension. The extension isn't in the image: the test clones comp-markdown/zed-compmd and installs
# it from Zed.
FROM compmd-editor-test-base

ARG ZED=v1.32.0
ARG ZED_SHA256=ce164b3f1f92cc947379c6c1dad359d0d7ac05fe1439a5ef387f4ddbc2a8221c
ARG RUST=1.99.0

USER root
RUN apt-get update \
 && apt-get install -y --no-install-recommends libvulkan1 mesa-vulkan-drivers libasound2t64 libxkbcommon-x11-0 rustup \
 && rm -rf /var/lib/apt/lists/*
USER writer

RUN curl -fsSL -o /tmp/zed.tar.gz "https://github.com/zed-industries/zed/releases/download/${ZED}/zed-linux-x86_64.tar.gz" \
 && echo "${ZED_SHA256}  /tmp/zed.tar.gz" | sha256sum -c - \
 && tar -xzf /tmp/zed.tar.gz -C /home/writer/.local \
 && ln -s /home/writer/.local/zed.app/bin/zed /home/writer/.local/bin/zed \
 && rm /tmp/zed.tar.gz \
 && rustup default "${RUST}" \
 && rustup target add wasm32-wasip2

# What xdotool types arrives as typed: no closing brackets, indents or completions added (README, decision 7).
COPY --chown=writer settings.json /home/writer/.config/zed/settings.json
