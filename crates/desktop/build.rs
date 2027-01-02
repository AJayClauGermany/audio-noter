//! Lets Tauri process its configuration and capabilities, and helps the linker for Android.

use std::{env, fs, io, path::PathBuf};

fn main() -> io::Result<()> {
    tauri_build::build();
    if env::var("CARGO_CFG_TARGET_OS").is_ok_and(|system| system == "android") {
        provide_pthread()?;
    }
    Ok(())
}

/// The speech library asks for `pthread`, which is a part of the C library on Android. An empty
/// library of that name satisfies the linker.
fn provide_pthread() -> io::Result<()> {
    let folder = PathBuf::from(env::var_os("OUT_DIR").unwrap_or_default());
    fs::write(folder.join("libpthread.a"), "!<arch>\n")?;
    println!("cargo::rustc-link-search=native={}", folder.display());
    Ok(())
}
