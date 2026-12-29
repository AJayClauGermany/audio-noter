//! Names for files that every system accepts.

use serde::{Deserialize, Serialize};

/// Longest name, in characters. Systems allow 255 bytes, and a character may need four of them.
const LONGEST: usize = 60;

/// Room for a number that tells two files apart.
const NUMBER: usize = 5;

/// The name of a file, without its extension. Has no characters that a system forbids or that could
/// lead to another folder, whatever it is made from.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
#[serde(from = "String")]
#[cfg_attr(feature = "specta", specta(type = String))]
pub struct FileName(String);

impl FileName {
    /// The name closest to this text, or `otherwise` if nothing of it can be used.
    pub(crate) fn new(text: &str, otherwise: &str) -> Self {
        let name = clean(text, LONGEST);
        Self(if name.is_empty() {
            otherwise.to_owned()
        } else {
            name
        })
    }

    /// The same with a number, for when there is such a file already.
    #[must_use]
    pub fn numbered(&self, number: usize) -> Self {
        let name = clean(&self.0, LONGEST.saturating_sub(NUMBER));
        Self(format!("{name} {number}"))
    }

    /// Whether a system could take both for the same file.
    pub(crate) fn is_like(&self, other: &Self) -> bool {
        self.0.to_lowercase() == other.0.to_lowercase()
    }

    /// The name with an extension.
    #[must_use]
    pub fn with_extension(&self, extension: &str) -> String {
        format!("{}.{extension}", self.0)
    }

    /// The name as it is.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl From<String> for FileName {
    fn from(text: String) -> Self {
        Self::new(&text, "Untitled")
    }
}

fn clean(text: &str, longest: usize) -> String {
    let allowed = text.replace(
        |character: char| character.is_control() || r#"/\:*?"<>|"#.contains(character),
        " ",
    );
    let words: Vec<_> = allowed.split_whitespace().collect();
    let name: String = words
        .join(" ")
        .trim_start_matches(['.', ' '])
        .chars()
        .take(longest)
        .collect();
    // Windows drops these at the end.
    name.trim_end_matches(['.', ' ']).to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stays_in_its_folder() {
        for (text, name) in [
            ("Chico CSS", "Chico CSS"),
            ("../../etc/passwd", "etc passwd"),
            ("C:\\a", "C a"),
            ("What? \"Now\"…", "What Now …"),
            (" .. ", "Untitled"),
            ("Zoë\n", "Zoë"),
        ] {
            assert_eq!(FileName::from(text.to_owned()).as_str(), name, "{text:?}");
        }
    }

    /// The frontend passes names back, which must not change them.
    #[test]
    fn a_name_made_from_a_name_is_the_same() {
        let long = FileName::new(&"ab .".repeat(40), "Note");
        for name in [long.numbered(1234), long, FileName::new("", "Note")] {
            assert_eq!(FileName::from(name.as_str().to_owned()), name);
        }
    }
}
