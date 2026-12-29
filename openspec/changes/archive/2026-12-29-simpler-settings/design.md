# Design

## Approach

- **`crates/voice`** says for each model who made it and what it can be used for, instead of giving it one purpose. A model that is used for both is loaded for each.
- **`crates/desktop`** has commands for the paths, and for opening a folder with the `open` crate.
- **The platform** gets a service, `Places`. Browsers do not say where they keep things, so theirs is empty.
- **The frontend** shows one sentence about the two chosen models. Everything else is behind "Choose models yourself".

## Tried

With an 11-second recording of English speech, on four processors without a graphics card.

- **Can the live models check a whole recording?** Yes. Nemotron took 1.0 s, Parakeet 0.8 s and Cohere Nano 0.5 s. All got every word right, and gave times for the words.
- **Can one model write along and check at once?** Not when it is loaded once: checking failed with "model busy", which happens when someone records again before the last recording is checked. Loaded twice, both worked at the same time.
- **Does it look right?** Screenshots on desktop and phone. On the phone, the dialog was wider than the screen because of a long option, which is fixed.

## Decisions

- **The recommended pair needs no choice.** It is shown as a sentence, not as a selection.
- **One model may do both.** It needs one download instead of two. Forbidding it would need an explanation, and the hint is one already.
- **The `open` crate, not Tauri's plugin.** It only opens a folder, and the frontend needs no permission for it.

None of these binds later changes, so none is recorded in `docs/decisions`.

## Risks

- **Opening a folder** was not tried in a file manager, as there was none. If it fails, the app says why, and the path can be copied.
- **Memory**: one model for both is loaded twice. Its file is only mapped into memory, so most of it should be shared.

## Open questions

None
