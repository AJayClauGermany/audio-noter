# Proposal

## Why

There is nothing to download. Whoever wants the app has to install Rust, Node.js and a C++ compiler, and build it. The web app has no address, so it cannot be put on a phone.

## What Changes

- Every merge into `main` becomes a release on GitHub with its own version: a disk image for Macs with Apple silicon, and an AppImage, a `.deb` and a `.rpm` for Linux.
- The links in README.md always lead to the latest release.
- The web app is at <https://ajayclaugermany.github.io/audio-noter/>, and updated with each release.
- Pull requests that could break this build everything as well, without releasing it.

## Left out

- Updating the installed app by itself. That needs a key which only the owner of the repository can make.
- Certificates from Apple. Until there is one, macOS asks before it opens the app for the first time.
- Windows and Macs with Intel processors.
- Android, which is a change of its own.

## Question

Does an app that was built on GitHub's computers work on other people's: does macOS let it use the microphone, and do the speech models run on an older processor?

## Capabilities

None. The app behaves as before.
