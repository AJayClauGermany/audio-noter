#!/usr/bin/env bash
# Says which version the current commit is or would be released as, without the `v` of its tag.
#
# Every release has a tag, so nothing has to be committed to make one. Each is one patch above the
# last. For a new minor or major version, raise `version` in Cargo.toml.
set -euo pipefail
cd "$(dirname "$0")/.."

newest() {
  grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | sed 's/^v//' | sort --version-sort | tail -n 1
}

# Released already, for example if a workflow runs again.
released="$(git tag --points-at HEAD | newest || true)"
if [[ -n "$released" ]]; then
  echo "$released"
  exit
fi

wanted="$(sed -n 's/^version = "\(.*\)"$/\1/p' Cargo.toml | head -n 1)"
last="$(git tag | newest || true)"
if [[ -z "$last" || "$(printf 'v%s\n' "$last" "$wanted" | newest)" != "$last" ]]; then
  echo "$wanted"
else
  echo "${last%.*}.$((${last##*.} + 1))"
fi
