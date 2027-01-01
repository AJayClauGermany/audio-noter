#!/usr/bin/env bash
# Cargo starts programs with this on macOS, see `.cargo/config.toml`.
#
# The Dock calls a program that is not in a bundle like its file, and Rust allows no space in that
# name. So the desktop app starts from a copy with the right one. What people install is a bundle.
set -euo pipefail

program="$1"
shift
if [[ "${program##*/}" == app-desktop ]]; then
  named="${program%/*}/Audio Noter"
  # macOS ends programs whose file was overwritten, so make a new one.
  rm -f "$named"
  cp "$program" "$named"
  program="$named"
fi
exec "$program" "$@"
