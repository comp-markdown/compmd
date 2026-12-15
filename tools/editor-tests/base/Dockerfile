# The base of the editor tests (tools/editor-tests/README.md): a clean Debian 13 with a virtual display, a window
# manager, Chromium as the default browser for the preview, and what a writer's machine has for the editors to build
# grammars and install packages (git, a C compiler, Node.js and npm). Nothing of CompMD is in it: each test installs
# that as a writer does. The display is 1920×1080; `shot` takes a screenshot into /report, `side-by-side` puts the
# editor on the left half and the browser on the right, and `type-file` types a file into the focused window.
#
# debian:trixie's index on Docker Hub on 2026-12-14. The packages are Debian 13's: Chromium 156, Node.js 20.19, Xvfb 21.1.
FROM debian:trixie@sha256:3cda3ca472ce45507a5109c6a3907093e24d9ae67d55954c9a07a45665dafba2

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      xvfb openbox xdotool x11-utils imagemagick dbus-x11 xdg-utils xterm \
      chromium fonts-dejavu fonts-liberation fonts-noto-color-emoji \
      ca-certificates curl gpg git build-essential tmux xz-utils unzip nodejs npm \
 && rm -rf /var/lib/apt/lists/*

COPY --chmod=755 browser shot side-by-side start-display type-file /usr/local/bin/

# The writer, uid 1000 so the screenshots in the mounted /report belong to the user who started the test. npm's global
# packages go in their home, as a writer without root installs them. A UTF-8 locale, as a writer's terminal has: in
# Debian's default, POSIX, tmux shows every character outside ASCII as `_`. tmux.conf is for the terminal editors.
RUN useradd --create-home --uid 1000 --shell /bin/bash writer \
 && mkdir /report && chown writer /report
USER writer
WORKDIR /home/writer
ENV LANG=C.UTF-8 DISPLAY=:99 BROWSER=/usr/local/bin/browser \
    NPM_CONFIG_PREFIX=/home/writer/.npm-global PATH=/home/writer/.npm-global/bin:/home/writer/.local/bin:$PATH
RUN mkdir -p /home/writer/.npm-global /home/writer/.local/bin /home/writer/notes
COPY --chown=writer tmux.conf /home/writer/.tmux.conf

# The browser script as the default browser: `xdg-open`, which the language server and the editors open the preview
# with, takes the default application for the address and uses `$BROWSER` only without one, so Chromium's own entry
# would win and fail for want of its sandbox.
COPY --chown=writer browser.desktop /home/writer/.local/share/applications/browser.desktop
RUN mkdir -p /home/writer/.config \
 && xdg-mime default browser.desktop x-scheme-handler/http x-scheme-handler/https text/html \
 && test "$(xdg-mime query default x-scheme-handler/http)" = browser.desktop

ENTRYPOINT ["start-display"]
