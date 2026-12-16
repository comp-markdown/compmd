#!/bin/sh
# Start the Windows virtual machine of the editor test (README.md, *Windows*): dockur/windows 6.06 installing Windows 11,
# capped at 4 CPUs and 8 GB, with the test's documents at \\host.lan\Data and the report's folder at /report:
# `sh tools/editor-tests/windows/start.sh <report folder>`. ~/.cache/compmd-editor-test-windows keeps the SSH key
# ssh.sh logs in with; the VM's disk is the Docker volume
# compmd-editor-test-windows, so a second start boots the installed Windows instead of installing it again. The first
# start downloads Windows from Microsoft and installs it, which takes about half an hour: the web viewer at
# http://127.0.0.1:8016 shows it. `stop.sh` shuts Windows down and ends the container.
set -eu
mkdir -p "$1"
report=$(realpath "$1")
state=$HOME/.cache/compmd-editor-test-windows
here=$(realpath "$(dirname "$0")")
mkdir -p "$state/oem"
[ -f "$state/id_ed25519" ] || ssh-keygen -q -t ed25519 -N "" -C compmd-editor-test-windows -f "$state/id_ed25519"
cp "$here/oem/install.bat" "$here/oem/setup.ps1" "$state/oem/"
cp "$state/id_ed25519.pub" "$state/oem/authorized_keys"
# RAM_SIZE leaves QEMU's own memory inside the container's 8 GB. RAM_CHECK=N turns off dockur's check of the free
# memory before it starts Windows: after the first start's download, the page cache of the 6 GB image fills the
# container's 8 GB, so the check found 91 MB free and stopped (decided 2026-12-16, CMD-783); the cache is given back to
# QEMU when it asks, and the 8 GB cap still bounds the VM. MONITOR is a QEMU monitor of the test's own (the image keeps
# another for itself), which shot.sh, keys.sh and type.sh talk to.
# Not --rm: a container that ends on its own keeps its log (`docker logs compmd-editor-test-windows`); stop.sh removes it.
docker rm compmd-editor-test-windows > /dev/null 2>&1 || true
docker run --detach --name compmd-editor-test-windows --cpus 4 --memory 8g --stop-timeout 120 \
  --device /dev/kvm --device /dev/net/tun --cap-add NET_ADMIN \
  --env VERSION=11 --env CPU_CORES=4 --env RAM_SIZE=6G --env RAM_CHECK=N --env DISK_SIZE=64G \
  --env USERNAME=writer --env PASSWORD=writer --env LANGUAGE=English --env REGION=en-US --env KEYBOARD=en-US \
  --env USER_PORTS=22 --env MONITOR=/run/shm/test-monitor.sock \
  --publish 127.0.0.1:8016:8006 --publish 127.0.0.1:2222:22 \
  --volume compmd-editor-test-windows:/storage --volume "$state/oem:/oem" --volume "$report:/report" \
  --volume "$here/../documents:/shared:ro" \
  dockurr/windows:6.06
