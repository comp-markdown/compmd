#!/bin/sh
# Shut the Windows virtual machine down (dockur/windows gives Windows the time to) and remove its container. Its disk, the
# Docker volume compmd-editor-test-windows, is kept: `docker volume rm compmd-editor-test-windows` removes it.
set -eu
docker stop --time 120 compmd-editor-test-windows
docker rm compmd-editor-test-windows
