#!/usr/bin/env bash
# Publishes the crates of a release (RELEASING.md, section 3), each after those it depends on by version:
# compmd-markdown, compmd-pack and compmd-macros, then compmd, compmd-host, compmd-project, compmd-components, compmd-lsp and
# tauri-plugin-compmd. A version crates.io has already is
# left as it is: the fork's version moves only when its code changes, and a release that failed halfway can run again.
#
#   .github/scripts/publish-crates.sh            # publishes, with CARGO_REGISTRY_TOKEN set
#   .github/scripts/publish-crates.sh --dry-run  # packages and builds what it would publish, and publishes nothing
set -euo pipefail
# The repository's root, wherever it is run from.
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

usage() {
  echo "usage: $0 [--dry-run]" >&2
  exit 2
}

# Only no argument publishes: anything but exactly `--dry-run`, a typo among them, is refused (audit S26).
dry_run=false
case "$#:${1:-}" in
  0:) ;;
  1:--dry-run) dry_run=true ;;
  *) usage ;;
esac

# The version of the package `$1` in the manifest `$2`, read without a lock file: the fork, `crates/markdown-rs/`, is a
# workspace of its own, whose checkout has none, and `cargo pkgid` needs one.
version_of() {
  cargo metadata --no-deps --format-version 1 --manifest-path "$2" | jq -r --arg name "$1" '.packages[] | select(.name == $name) | .version'
}

# Whether crates.io has version `$2` of the crate `$1`: yes on 200, no on 404. Any other answer, or none, stops the
# release, since a failed probe isn't a version crates.io lacks (audit B25).
published() {
  local status
  status="$(curl -s -o /dev/null -w '%{http_code}' -A "comp-markdown/compmd release workflow" "https://crates.io/api/v1/crates/$1/$2" || true)"
  case "$status" in
    200) return 0 ;;
    404) return 1 ;;
    *)
      echo "::error::crates.io answered $status for $1@$2: can't tell whether it is published"
      exit 1
      ;;
  esac
}

# The root workspace's crates a dry run builds from their packages, in one call, once each is listed.
unpublished_root=()

# Publishes the package `$1` of the manifest `$2`, with `cargo publish`'s further arguments after them.
publish() {
  local version
  version="$(version_of "$1" "$2")"
  if [ -z "$version" ]; then
    echo "::error::no version for $1 in $2"
    exit 1
  fi
  if published "$1" "$version"; then
    echo "$1@$version is on crates.io already"
  elif [ "$dry_run" = true ]; then
    # Listing checks what publishing would, before anything is published: that every file the package holds is
    # committed, or allowed not to be.
    cargo package --manifest-path "$2" -p "$1" --list "${@:3}" > /dev/null
    if [ "$2" = Cargo.toml ]; then
      unpublished_root+=("$1")
    elif [ "$1" = compmd-markdown ]; then
      # The fork depends on none of the others, so it is built from its package alone.
      cargo package --manifest-path "$2" -p "$1"
    fi
    echo "$1@$version would be published"
  else
    cargo publish --manifest-path "$2" -p "$1" "${@:3}"
  fi
}

# Builds the root workspace's unpublished crates from their packages, as `cargo publish` will, in one call, so each is
# built against the packages of the others (crates.io doesn't have them yet). compmd-markdown is a workspace of its own,
# so the local fork stands in for it, built from its package above. `--allow-dirty`: compmd-lsp's preview is ignored by
# git, and listing each crate has checked what is committed. tauri-plugin-compmd is built from its package in the Tauri
# check (`cargo make tauri-package`), where WebKitGTK is.
build_root_packages() {
  local selected=()
  local crate
  for crate in "${unpublished_root[@]}"; do
    selected+=(-p "$crate")
  done
  cargo package "${selected[@]}" --allow-dirty --config "patch.crates-io.compmd-markdown.path='crates/markdown-rs'"
}

publish compmd-markdown crates/markdown-rs/Cargo.toml
publish compmd-pack Cargo.toml
publish compmd-macros Cargo.toml
publish compmd Cargo.toml
publish compmd-host Cargo.toml
# The language server and the crates it depends on (docs/releases.md, decision 9).
publish compmd-project Cargo.toml
publish compmd-components Cargo.toml
# Its preview is the build's (release.yml's `preview` job), ignored by git, so cargo counts it as uncommitted:
# `--allow-dirty` lets it in.
publish compmd-lsp Cargo.toml --allow-dirty
# Not built again here: building Tauri on Linux needs WebKitGTK, and the Tauri check built its package and tested this
# commit before the release went on (release.yml).
publish tauri-plugin-compmd crates/tauri/Cargo.toml --no-verify

if [ "$dry_run" = true ] && [ "${#unpublished_root[@]}" -gt 0 ]; then
  build_root_packages
fi
