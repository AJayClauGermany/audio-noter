---
id: GEN-008
title: Every merge is a release
domain: general
rules: false
files: [".github/workflows/release.yml", "scripts/version.sh", ".github/release-notes.md"]
---

## Context

People should get a change once it is merged, without anyone having to remember to release it. They install the app on computers and phones, and the web app keeps their notes in the browser, under its address.

## Decision

Each merge into `main` builds everything and releases it on GitHub, with a tag such as `v0.1.7`. The tags are the only record of versions: `scripts/version.sh` counts up from the last one. `version` in `Cargo.toml` only says from where to count, for a new minor or major version.

The files have the same names in every release, so that links to `releases/latest/download` never change. The web app stays at `https://ajayclaugermany.github.io/audio-noter/`.

## Instead of

- **A commit for each version, as release-please and semantic-release make.** They need the right to push to `main`, and every release would need a second merge or start a second build.
- **Tags that someone pushes.** That is easily forgotten.
- **One release that is replaced each time.** Nobody could go back to the version before, or say which one they have.

## Consequences

- `main` has to work at any time. Pull requests that change Rust or the builds therefore build all packages before they are merged.
- The version in `Cargo.toml` is not the one that people see. Builds on a developer's computer have the former.
- Moving the web app to another address loses the notes of everyone who uses it, because browsers keep them for each address. It would first need a way to take them along.
- Reconsider if releases become more frequent than people want to update, or once the app updates itself.

## Enforced by

- `.github/workflows/release.yml` makes the releases, and fails if a package cannot be built.
- Nothing keeps the address. No check can know that a repository will be renamed.
