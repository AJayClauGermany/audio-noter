# Proposal

## Why

Ideas come when the phone is at hand and the computer is not. An Android app can be installed from a file, without a store.

## What Changes

- Each release has `Audio-Noter-Android.apk`, for phones with a 64-bit ARM processor and Android 8 or later.
- It is the same app as on the desktop: it records, keeps notes, and can download the speech models and transcribe on the phone.

## Left out

- The Play Store, and iPhones. Those use the web app.
- Anything made for small screens that the web app does not have.
- Recording while another app is in front.

## Question

Is the desktop app, built for Android, good enough to take notes with? Keep it if recording works and a model transcribes in a bearable time on a real phone. Drop it if the web app does the same with less.

## Result

Kept, as the user decided. In the emulator, it records, and the recording is still there after the app was ended. Nobody has tried it on a real phone yet, so how long a model takes to transcribe there is unknown.

Each release now needs the Android app, so that its link in README.md always works.
