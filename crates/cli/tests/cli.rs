//! Runs the real binary.

#[cfg(test)]
mod tests {
    use std::{
        fs,
        io::Write as _,
        process::{Command, Output, Stdio},
    };

    fn app(args: &[&str], input: &str) -> Output {
        let mut app = Command::new(env!("CARGO_BIN_EXE_app"))
            .args(args)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        app.stdin
            .take()
            .unwrap()
            .write_all(input.as_bytes())
            .unwrap();
        app.wait_with_output().unwrap()
    }

    #[test]
    fn tidies_standard_input() {
        let output = app(&["tidy"], "Um, so we wait.\n");
        assert!(output.status.success());
        assert_eq!(output.stdout, b"So we wait.\n");
    }

    #[test]
    fn shows_disagreements() {
        let directory = tempfile::tempdir().unwrap();
        let file = |name: &str, text: &str| {
            let path = directory.path().join(name);
            fs::write(&path, text).unwrap();
            path.to_str().unwrap().to_owned()
        };
        let checked = file("checked", "Meet Zoë at eight.");
        let draft = file("draft", "meet Zoe at eight");
        let output = app(&["compare", &checked, &draft], "");
        assert!(output.status.success());
        assert_eq!(
            String::from_utf8(output.stdout).unwrap(),
            "  Meet\n+ Zoë\n- Zoe\n  at eight.\n"
        );
    }

    #[test]
    fn reports_errors_on_stderr() {
        let output = app(&["compare", "missing", "missing"], "");
        assert!(!output.status.success());
        assert_eq!(output.stdout, b"");
        assert!(String::from_utf8_lossy(&output.stderr).contains("could not read missing"));
    }
}
