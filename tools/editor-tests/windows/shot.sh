#!/bin/sh
# Write Windows' display to the report's folder as <name>.png: `sh tools/editor-tests/windows/shot.sh 01-install`.
# QEMU draws it from the virtual screen, so it shows whatever is there: setup, the sign-in screen or the desktop.
set -eu
here=$(dirname "$0")
sh "$here/monitor.sh" "screendump /report/$1.png -f png" > /dev/null
docker exec compmd-editor-test-windows chown "$(id -u):$(id -g)" "/report/$1.png"
echo "$1.png"
