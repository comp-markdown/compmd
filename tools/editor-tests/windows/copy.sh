#!/bin/sh
# Copy a file into Windows as the writer, over the same SSH server as ssh.sh: an editor's settings for the test
# (README.md, decision 7), `sh tools/editor-tests/windows/copy.sh tools/editor-tests/vscode/settings.json
# 'AppData/Roaming/Code/User/settings.json'`. The destination is relative to the writer's home folder, with forward
# slashes, and its folder must exist.
set -eu
state=$HOME/.cache/compmd-editor-test-windows
exec scp -i "$state/id_ed25519" -P 2222 -o BatchMode=yes -o ConnectTimeout=5 -o StrictHostKeyChecking=accept-new \
  -o UserKnownHostsFile="$state/known_hosts" "$1" "writer@127.0.0.1:$2"
