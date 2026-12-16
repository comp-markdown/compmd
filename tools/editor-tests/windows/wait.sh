#!/bin/sh
# Return once Windows answers over SSH: on a first start, once it is installed and oem/setup.ps1 has run (about half
# an hour); on a later one, once it has booted. It gives up after an hour, or as soon as the container has ended.
set -eu
here=$(dirname "$0")
tries=0
until sh "$here/ssh.sh" 'echo ready' 2>/dev/null; do
  [ "$(docker container inspect --format '{{.State.Running}}' compmd-editor-test-windows 2>/dev/null)" = true ] || {
    echo "The container has ended: docker logs compmd-editor-test-windows" >&2; exit 1; }
  tries=$((tries + 1))
  [ "$tries" -lt 360 ] || { echo "No answer over SSH after an hour." >&2; exit 1; }
  sleep 10
done
