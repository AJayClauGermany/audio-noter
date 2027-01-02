//! Lets Tauri process its configuration and capabilities, and gives linkers what they miss.

use std::{
    env, fs, io,
    path::{Path, PathBuf},
    process::Command,
};

fn main() -> io::Result<()> {
    tauri_build::build();
    match env::var("CARGO_CFG_TARGET_OS").as_deref() {
        Ok("android") => provide_cpp(),
        Ok("macos") => provide_version_check(),
        _ => Ok(()),
    }
}

/// The speech library is C++, whose standard library Android does not have, so it becomes a part of
/// the app. It also asks for `pthread`, which is in the C library there: an empty library of that
/// name satisfies the linker.
fn provide_cpp() -> io::Result<()> {
    let folder = PathBuf::from(env::var_os("OUT_DIR").unwrap_or_default());
    fs::write(folder.join("libpthread.a"), "!<arch>\n")?;
    println!("cargo::rustc-link-search=native={}", folder.display());
    println!("cargo::rustc-link-arg=-lc++_static");
    println!("cargo::rustc-link-arg=-lc++abi");
    // Otherwise the app is built even if something is missing, and ends as soon as it starts.
    println!("cargo::rustc-link-arg=-Wl,-z,defs");
    Ok(())
}

/// The speech library asks which version of macOS it runs on, to use what only newer ones have. The
/// answer is in a library of Apple's compiler, which Rust does not link.
fn provide_version_check() -> io::Result<()> {
    let answer = Command::new("cc").arg("--print-resource-dir").output()?;
    let folder = String::from_utf8_lossy(&answer.stdout);
    let library = Path::new(folder.trim()).join("lib/darwin/libclang_rt.osx.a");
    println!("cargo::rustc-link-arg={}", library.display());
    Ok(())
}
