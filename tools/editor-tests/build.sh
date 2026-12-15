#!/bin/sh
# Build the base image and one editor's: `sh tools/editor-tests/build.sh <vscode|zed|emacs|neovim|helix>`, from the
# repository's root. Each image is built with its own folder as its context; Helix's with editors/helix, the drafts it
# installs. The editor's own folder is also the named context `harness`, for Helix's config.toml. The build is capped
# like the run (README.md, *The machine is shared*).
set -eu
editor=$1
here=$(dirname "$0")
docker build --cpu-quota 400000 --memory 8g --tag compmd-editor-test-base "$here/base"
case $editor in
  helix) context=editors/helix ;;
  vscode|zed|emacs|neovim) context="$here/$editor" ;;
  *) echo "no such editor: $editor" >&2; exit 2 ;;
esac
docker build --cpu-quota 400000 --memory 8g --tag "compmd-editor-test-$editor" --file "$here/$editor/Dockerfile" \
  --build-context "harness=$here/$editor" "$context"
