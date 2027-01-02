# Design

## Approach

`.github/workflows/release.yml` builds everything side by side: a disk image on a Mac with Apple silicon, three packages on Linux, the Android app, and the web app. A last job makes the release, once all files are there. Another one puts the web app on GitHub Pages.

`scripts/version.sh` reads the next version from the tags. The build gets it from outside, so nothing is committed.

Each package is installed and started on the computer that built it, before it is released.

## Tried

- **Does the Mac app link?** Not at first: the speech library needs a function that only Apple's compiler brings along. `crates/desktop/build.rs` now links it.
- **Can it be signed without a certificate?** Yes, with the signature that only says the file is complete. Apple's tool first refused our list of permissions, because it does not accept comments or `<true />`.
- **Do the models run on other processors?** By default, they are built for the processor that builds them. `GGML_NATIVE=OFF` builds them for AVX2, which computers have had since about 2013.
- **Does Linux work with older systems?** Only with those as old as Ubuntu 24.04, where it is built. GitHub stops offering 22.04 in spring 2027.
- **Do the packages start?** Yes, on GitHub's computers: the disk image on a Mac with Apple silicon, and the `.deb` and the AppImage on Ubuntu 24.04. The workflow repeats this for each release. The `.rpm` is built, but was not tried.
- **Does the web app work in a folder of a website?** Yes, with `BASE_PATH`. The end-to-end tests now run there, also offline.

## Decisions

- Every merge is a release, with versions from tags: [GEN-008](../../../../docs/decisions/GEN-008-every-merge-is-a-release.md).
- If several merges wait, only the last becomes a release. It has all of them.
- A release can do without Android, which is being tried out, but not without Mac or Linux.

## Risks

- **Nobody has opened a download on their own Mac.** What macOS asks there cannot be seen on GitHub's computers. Without a certificate, it may ask for the microphone again after each update.
- **The web app waits for a setting** that only the owner of the repository can change: Settings → Pages → Source: "GitHub Actions". Until then, that job fails, and the release is made anyway.

## Open questions

None
