#!/bin/sh
# Stop one editor's container (started with --rm, so it is removed): `sh tools/editor-tests/stop.sh <editor>`.
set -eu
docker stop "compmd-editor-test-$1"
