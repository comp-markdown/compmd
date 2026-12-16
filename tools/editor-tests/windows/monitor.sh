#!/bin/sh
# Send commands to the test's own QEMU monitor (start.sh's MONITOR), one argument each, in one connection:
# `sh tools/editor-tests/windows/monitor.sh 'info version'`, which prints the monitor's replies. shot.sh, keys.sh and
# type.sh are built on it.
set -eu
docker exec compmd-editor-test-windows sh -c \
  'printf "%s\n" "$@" | nc -U -q 1 /run/shm/test-monitor.sock' monitor "$@"
