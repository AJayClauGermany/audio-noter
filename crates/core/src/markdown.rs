//! The little Markdown that notes consist of.

/// A line of Markdown, split into what it is and what it says.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Line<'a> {
    /// Such as `## ` or `- [ ] `, with the spaces around it. Empty for ordinary text.
    pub(crate) marker: &'a str,
    /// Everything after the marker.
    pub(crate) text: &'a str,
}

/// How the editor writes characters that could be HTML, after the `&`. It keeps empty paragraphs with
/// the last one.
const ENTITIES: [(&str, char); 4] = [("amp;", '&'), ("lt;", '<'), ("gt;", '>'), ("nbsp;", ' ')];

/// What a line that stands for a recording has around its id.
const RECORDING: (&str, &str) = ("![](recording:", ")");

/// The line that stands for a recording in a note.
pub(crate) fn recording_line(id: &str) -> String {
    let (start, end) = RECORDING;
    format!("{start}{id}{end}")
}

/// The id of the recording that this line stands for, if it is such a line.
pub(crate) fn recording_id(line: &str) -> Option<&str> {
    let (start, end) = RECORDING;
    line.trim().strip_prefix(start)?.strip_suffix(end)
}

/// Text as Markdown that says exactly this. Written like the editor writes it, so that text can be
/// found again in a note.
pub(crate) fn escape(text: &str) -> String {
    let mut escaped = String::with_capacity(text.len());
    for character in text.chars() {
        match character {
            '\\' | '`' | '*' | '_' | '[' | ']' | '~' => escaped.extend(['\\', character]),
            '&' => escaped.push_str("&amp;"),
            '<' => escaped.push_str("&lt;"),
            '>' => escaped.push_str("&gt;"),
            _ => escaped.push(character),
        }
    }
    escaped
}

impl<'a> Line<'a> {
    pub(crate) fn new(line: &'a str) -> Self {
        let content = line.trim_start();
        let after = after_heading(content)
            .or_else(|| after_bullet(content))
            .or_else(|| after_number(content))
            .or_else(|| content.strip_prefix("> "))
            .unwrap_or(content);
        // `after` is the end of `line`, so this is a boundary between characters.
        let (marker, text) = line
            .split_at_checked(line.len().saturating_sub(after.len()))
            .unwrap_or(("", line));
        Self { marker, text }
    }

    /// What someone reads, without marks for bold, italics and the like.
    pub(crate) fn plain(self) -> String {
        let mut plain = String::with_capacity(self.text.len());
        let mut characters = self.text.chars();
        while let Some(character) = characters.next() {
            match character {
                '\\' => plain.extend(characters.next()),
                '*' | '_' | '`' | '~' => {}
                '&' => {
                    let entity = ENTITIES.into_iter().find_map(|(entity, meant)| {
                        Some((characters.as_str().strip_prefix(entity)?, meant))
                    });
                    if let Some((rest, meant)) = entity {
                        characters = rest.chars();
                        plain.push(meant);
                    } else {
                        plain.push('&');
                    }
                }
                _ => plain.push(character),
            }
        }
        plain.trim().to_owned()
    }
}

fn after_heading(content: &str) -> Option<&str> {
    let text = content.trim_start_matches('#');
    let level = content.len().saturating_sub(text.len());
    (1..=6)
        .contains(&level)
        .then(|| text.strip_prefix(' '))
        .flatten()
}

fn after_bullet(content: &str) -> Option<&str> {
    let text = content.strip_prefix(['-', '*', '+'])?.strip_prefix(' ')?;
    let task = ["[ ] ", "[x] ", "[X] "];
    Some(
        task.iter()
            .find_map(|checkbox| text.strip_prefix(checkbox))
            .unwrap_or(text),
    )
}

fn after_number(content: &str) -> Option<&str> {
    let text = content.trim_start_matches(|character: char| character.is_ascii_digit());
    if text.len() == content.len() {
        return None;
    }
    text.strip_prefix(". ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn separates_markers_from_text() {
        for (line, marker, text) in [
            ("## Plan", "## ", "Plan"),
            ("  - [ ] Call Ada", "  - [ ] ", "Call Ada"),
            ("12. Twelfth", "12. ", "Twelfth"),
            ("> Quote", "> ", "Quote"),
            ("#hashtag", "", "#hashtag"),
            ("2026 was fine", "", "2026 was fine"),
            ("-5 degrees", "", "-5 degrees"),
            ("", "", ""),
        ] {
            assert_eq!(Line::new(line), Line { marker, text }, "{line:?}");
        }
    }

    #[test]
    fn shows_what_someone_reads() {
        let plain = |line| Line::new(line).plain();
        assert_eq!(plain("- **Call** _Ada_ at `8`"), "Call Ada at 8");
        assert_eq!(plain("R&D"), "R&D");
    }

    /// Tries every pair of ASCII characters that are not spaces, which covers everything that can
    /// combine into Markdown or an entity. See GEN-006.
    #[test]
    fn escaped_text_says_what_it_said() {
        for first in '!'..='~' {
            for second in '!'..='~' {
                let text = format!("x{first}{second}amp;");
                assert_eq!(Line::new(&escape(&text)).plain(), text);
            }
        }
    }
}
