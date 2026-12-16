#!/bin/sh
# Run a PowerShell command in Windows as the writer, over the OpenSSH server oem/setup.ps1 set up:
# `sh tools/editor-tests/windows/ssh.sh 'code --version'`. It runs outside the writer's desktop session, so it is for
# installing and checking, not for what the screenshots show (keys.sh and type.sh drive that).
set -eu
state=$HOME/.cache/compmd-editor-test-windows
exec ssh -i "$state/id_ed25519" -p 2222 -o BatchMode=yes -o ConnectTimeout=5 -o StrictHostKeyChecking=accept-new \
  -o UserKnownHostsFile="$state/known_hosts" writer@127.0.0.1 "$@"
