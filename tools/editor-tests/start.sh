#!/bin/sh
# Start one editor's container, capped at 4 CPUs and 8 GB, with an init that reaps the processes the editors leave,
# the test's documents read-only at /documents and the report's folder at /report:
# `sh tools/editor-tests/start.sh <editor> <report folder>`. The test then runs in it with
# `docker exec compmd-editor-test-<editor> …` (README.md), and `stop.sh` ends it. Electron and Chromium run without
# their own sandbox, which needs privileges a container doesn't have: the container is the sandbox.
set -eu
editor=$1
mkdir -p "$2"
report=$(realpath "$2")
here=$(realpath "$(dirname "$0")")
docker run --detach --rm --init --name "compmd-editor-test-$editor" --cpus 4 --memory 8g --shm-size 1g \
  --volume "$here/documents:/documents:ro" --volume "$report:/report" \
  "compmd-editor-test-$editor"
# Returns once the display is up, so the test's first window doesn't start before it.
until docker exec "compmd-editor-test-$editor" xdpyinfo >/dev/null 2>&1; do sleep 0.2; done
