#!/bin/sh
# Send commands to the test's own QEMU monitor (start.sh's MONITOR), one argument each, in one connection:
# `sh tools/editor-tests/windows/monitor.sh 'info version'`, which prints the monitor's replies. shot.sh, keys.sh and
# type.sh are built on it.
set -eu
# QEMU drops what it hasn't done when the connection closes, and a key takes about 0.1 s (keys.sh holds each 50 ms), so
# the connection stays open a second for every 5 commands after the last is sent.
wait=$(( $# / 5 + 1 ))
docker exec compmd-editor-test-windows sh -c \
  'wait=$1; shift; printf "%s\n" "$@" | nc -U -q "$wait" /run/shm/test-monitor.sock' monitor "$wait" "$@"
