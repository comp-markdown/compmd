# Both machines of the preview's test over SSH (run.sh): the Neovim image with OpenSSH's client and server.
FROM compmd-editor-test-neovim

USER root
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssh-client openssh-server \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd
USER writer
