# Debian 13's Emacs 30.1 with its graphical build. The mode isn't in the image: the test installs it with
# `package-vc-install`, as the mode's README says until it is on MELPA.
FROM compmd-editor-test-base

USER root
RUN apt-get update \
 && apt-get install -y --no-install-recommends emacs-gtk \
 && rm -rf /var/lib/apt/lists/*
USER writer

COPY --chown=writer init.el /home/writer/.emacs.d/init.el
