#!/bin/sh
# Press keys in Windows, one argument each, in QEMU's names joined by `-` for a combination:
# `sh tools/editor-tests/windows/keys.sh meta_l-r ret ctrl-shift-p esc`. type.sh types text.
set -eu
here=$(dirname "$0")
for key in "$@"; do
  set -- "$@" "sendkey $key 50"
  shift
done
sh "$here/monitor.sh" "$@" > /dev/null
