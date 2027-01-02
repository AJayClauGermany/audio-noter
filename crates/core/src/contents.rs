//! What is in a note: its text, with a line for each recording, and the recordings themselves.

use serde::{Deserialize, Serialize};

use crate::{
    FileName, Transcript,
    markdown::{recording_id, recording_line},
    notes::readable,
};

/// What is around the name of a sound file, in the comment that says where it belongs.
const SOUND_COMMENT: (&str, &str) = ("<!-- Audio: ", " -->");

/// How the editor writes an empty paragraph.
const EMPTY_PARAGRAPH: &str = "&nbsp;";

/// A recording of a note.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Recorded {
    /// Identifies it.
    pub id: String,
    /// What the person called it. Empty if they did not.
    pub name: String,
    /// A shorter version of what was said, in Markdown.
    pub summary: Option<String>,
    /// Everything that was said.
    pub transcript: Transcript,
    /// Whether its sound still exists.
    pub has_sound: bool,
}

/// A note.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
pub struct Contents {
    /// Its text, in Markdown.
    pub body: String,
    /// Its recordings, in any order. Those without a line in the body are not part of the text.
    pub recordings: Vec<Recorded>,
}

/// What to write in place of a recording.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
pub enum Detail {
    /// Its summary, or everything that was said if it has none.
    Summaries,
    /// Everything that was said.
    Everything,
    /// Nothing where there is a sound file, for a computer that will transcribe it. Everything that
    /// was said where there is none.
    SoundOnly,
}

/// The sound of a recording that belongs next to a document.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
pub struct SoundFile {
    /// Identifies the recording.
    pub id: String,
    /// What to call the file, before `.wav`. No two of a document are the same.
    pub name: FileName,
}

/// A note that can be read without this app.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
pub struct Document {
    /// What to call the file, before `.md`.
    pub name: FileName,
    /// The whole note.
    pub markdown: String,
    /// The sound files that comments in the text name.
    pub sounds: Vec<SoundFile>,
}

/// Gives each recording that has no line in the body one: in place of its words, if they are there
/// as they were said, and otherwise at the top. Notes were kept without these lines at first.
#[must_use]
#[tracing::instrument(skip_all)]
pub fn place(contents: &Contents) -> String {
    let mut body = contents.body.clone();
    let mut top: Vec<String> = Vec::new();
    for recording in &contents.recordings {
        let line = recording_line(&recording.id);
        if body.lines().any(|it| it.trim() == line) {
            continue;
        }
        if let Some((before, after)) = around(&body, &recording.transcript.to_markdown()) {
            body = blocks([before, &line, after]);
        } else {
            top.push(line);
        }
    }
    top.push(body);
    blocks(top.iter().map(String::as_str))
}

/// What is before and after these paragraphs, if the body has them as paragraphs of their own.
fn around<'a>(body: &'a str, paragraphs: &str) -> Option<(&'a str, &'a str)> {
    if paragraphs.is_empty() {
        return None;
    }
    body.match_indices(paragraphs).find_map(|(start, found)| {
        let before = body.get(..start)?;
        let after = body.get(start.checked_add(found.len())?..)?;
        let is_whole = (before.is_empty() || before.ends_with("\n\n"))
            && (after.is_empty() || after.starts_with("\n\n"));
        is_whole.then_some((before, after))
    })
}

fn blocks<'a>(blocks: impl IntoIterator<Item = &'a str>) -> String {
    let blocks = blocks.into_iter().map(|block| block.trim_matches('\n'));
    let blocks: Vec<_> = blocks.filter(|block| !block.is_empty()).collect();
    blocks.join("\n\n")
}

/// Writes a note as Markdown, with text in place of its recordings. With `with_sound`, a comment
/// before that text names the sound file.
#[must_use]
#[tracing::instrument(skip_all)]
pub fn write_out(contents: &Contents, detail: Detail, with_sound: bool) -> Document {
    let find = |id: &str| contents.recordings.iter().find(|it| it.id == id);
    let text = |recording: &Recorded| match (detail, &recording.summary) {
        (Detail::Summaries, Some(summary)) => summary.clone(),
        (Detail::SoundOnly, _) if with_sound && recording.has_sound => String::new(),
        (Detail::Summaries, None) | (Detail::Everything | Detail::SoundOnly, _) => {
            recording.transcript.to_markdown()
        }
    };
    let title = readable(&contents.body, |id| {
        find(id).map(|recording| (recording.name.as_str(), text(recording)))
    })
    .next();

    let mut sounds: Vec<SoundFile> = Vec::new();
    let mut lines = Lines::default();
    for line in contents.body.lines() {
        let Some(id) = recording_id(line) else {
            lines.push(line);
            continue;
        };
        let Some(recording) = find(id) else {
            continue;
        };
        if with_sound && recording.has_sound {
            let file = sound_file(&mut sounds, recording).with_extension("wav");
            let (start, end) = SOUND_COMMENT;
            lines.push(&format!("{start}{file}{end}"));
            lines.push("");
        }
        text(recording).lines().for_each(|line| lines.push(line));
    }
    Document {
        name: FileName::new(&title.unwrap_or_default(), "Note"),
        markdown: lines.finish(),
        sounds,
    }
}

/// The body of a note that [`write_out`] wrote, with lines for these recordings in place of the
/// comments that name their files.
#[must_use]
#[tracing::instrument(skip_all)]
pub fn read_in(markdown: &str, sounds: &[SoundFile]) -> String {
    let (start, end) = SOUND_COMMENT;
    let named = |line: &str| {
        let file = line.trim().strip_prefix(start)?.strip_suffix(end)?;
        let sound = sounds
            .iter()
            .find(|it| it.name.with_extension("wav") == file)?;
        Some(recording_line(&sound.id))
    };
    let body: Vec<_> = markdown
        .lines()
        // Such a line would take a recording from the note that it belongs to.
        .filter(|line| recording_id(line).is_none())
        .map(|line| named(line).unwrap_or_else(|| line.to_owned()))
        .collect();
    body.join("\n").trim_matches('\n').to_owned()
}

/// What the sound file of a recording is called. Adds it if it is not among them yet.
fn sound_file(sounds: &mut Vec<SoundFile>, recording: &Recorded) -> FileName {
    if let Some(sound) = sounds.iter().find(|sound| sound.id == recording.id) {
        return sound.name.clone();
    }
    let wanted = FileName::new(&recording.name, "Recording");
    let is_free = |name: &FileName| !sounds.iter().any(|sound| sound.name.is_like(name));
    let mut name = wanted.clone();
    let mut number: usize = 1;
    while !is_free(&name) {
        number = number.saturating_add(1);
        name = wanted.numbered(number);
    }
    sounds.push(SoundFile {
        id: recording.id.clone(),
        name: name.clone(),
    });
    name
}

/// Lines of Markdown, without the empty paragraphs that people leave while writing.
#[derive(Default)]
struct Lines {
    text: String,
    is_after_gap: bool,
    is_code: bool,
}

impl Lines {
    fn push(&mut self, line: &str) {
        let content = line.trim();
        if !self.is_code && (content.is_empty() || content == EMPTY_PARAGRAPH) {
            self.is_after_gap = true;
            return;
        }
        if content.starts_with("```") {
            self.is_code = !self.is_code;
        }
        if !self.text.is_empty() {
            self.text
                .push_str(if self.is_after_gap { "\n\n" } else { "\n" });
        }
        self.is_after_gap = false;
        self.text.push_str(line);
    }

    fn finish(mut self) -> String {
        if !self.text.is_empty() {
            self.text.push('\n');
        }
        self.text
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn recorded(id: &str, name: &str, said: &str) -> Recorded {
        Recorded {
            id: id.to_owned(),
            name: name.to_owned(),
            summary: None,
            transcript: Transcript::untimed(said),
            has_sound: true,
        }
    }

    fn contents(body: &str, recordings: Vec<Recorded>) -> Contents {
        Contents {
            body: body.to_owned(),
            recordings,
        }
    }

    #[test]
    fn a_recording_takes_the_place_of_its_words() {
        let placed = |body: &str| {
            place(&contents(
                body,
                vec![
                    recorded("a", "", "Um, a_b."),
                    recorded("b", "", "Two."),
                    recorded("c", "", ""),
                ],
            ))
        };
        assert_eq!(
            placed("# Plan\n\nUm, a\\_b.\n\n&nbsp;\n\nTwo.\n\n- [ ] Two."),
            "![](recording:c)\n\n# Plan\n\n![](recording:a)\n\n&nbsp;\n\n![](recording:b)\n\n- [ ] Two."
        );
        // Edited, in a list, or in the middle of a paragraph: nothing that someone wrote is lost.
        assert_eq!(
            placed("Um, b.\n\n- Two.\n\nTwo. Three."),
            "![](recording:a)\n\n![](recording:b)\n\n![](recording:c)\n\n\
             Um, b.\n\n- Two.\n\nTwo. Three."
        );
    }

    #[test]
    fn placing_twice_changes_nothing() {
        let mut note = contents("One.\n\nOne.", vec![recorded("a", "", "One.")]);
        note.body = place(&note);
        assert_eq!(note.body, "![](recording:a)\n\nOne.");
        assert_eq!(place(&note), note.body);
    }

    #[test]
    fn writes_text_in_place_of_recordings() {
        let mut summarized = recorded("a", "Idea", "Um, a framework.");
        summarized.summary = Some("A *framework*.".to_owned());
        let note = contents(
            "&nbsp;\n\n# Chico: CSS\n\n![](recording:a)\n\n&nbsp;\n\n&nbsp;\n\n![](recording:b)\n\n\
             ![](recording:gone)\n\n```\na\n\n\nb\n```",
            vec![summarized, recorded("b", "", ""), recorded("c", "", "Out")],
        );
        let short = write_out(&note, Detail::Summaries, false);
        assert_eq!(short.name.as_str(), "Chico CSS");
        assert_eq!(
            short.markdown,
            "# Chico: CSS\n\nA *framework*.\n\n```\na\n\n\nb\n```\n"
        );
        assert_eq!(short.sounds, []);
        let long = write_out(&note, Detail::Everything, false);
        assert_eq!(
            long.markdown,
            "# Chico: CSS\n\nUm, a framework.\n\n```\na\n\n\nb\n```\n"
        );
    }

    #[test]
    fn names_each_sound_file_once() {
        let mut silent = recorded("d", "Gone", "Four");
        silent.has_sound = false;
        let lines = ["a", "b", "c", "d", "a"].map(recording_line).join("\n\n");
        let note = contents(
            &lines,
            vec![
                recorded("a", "Idea?", "One"),
                recorded("b", "idea", "Two"),
                recorded("c", "", "Three"),
                silent,
            ],
        );
        let document = write_out(&note, Detail::Summaries, true);
        assert_eq!(document.name.as_str(), "Idea");
        assert_eq!(
            document.markdown,
            "<!-- Audio: Idea.wav -->\n\nOne\n\n<!-- Audio: idea 2.wav -->\n\nTwo\n\n\
             <!-- Audio: Recording.wav -->\n\nThree\n\nFour\n\n<!-- Audio: Idea.wav -->\n\nOne\n"
        );
        assert_eq!(document.sounds.len(), 3);
    }

    #[test]
    fn a_note_can_be_read_where_it_was_sent() {
        let body = "# Trip\n\n- [ ] Tickets\n\n![](recording:a)\n\nLater:\n\n![](recording:b)";
        let mut lost = recorded("c", "", "Only words");
        lost.has_sound = false;
        let note = contents(
            &format!("{body}\n\n![](recording:c)"),
            vec![recorded("a", "Idea?", "One"), recorded("b", "", ""), lost],
        );
        let sent = write_out(&note, Detail::SoundOnly, true);
        assert!(!sent.markdown.contains("One"));
        assert_eq!(
            read_in(&sent.markdown, &sent.sounds),
            format!("{body}\n\nOnly words")
        );
    }

    #[test]
    fn reading_takes_only_what_came_along() {
        let sounds = [SoundFile {
            id: "a".to_owned(),
            name: FileName::from("Call".to_owned()),
        }];
        assert_eq!(
            read_in(
                "<!-- Audio: Idea.wav -->\r\n\r\n![](recording:other)\r\nText\r\n",
                &sounds
            ),
            "<!-- Audio: Idea.wav -->\n\nText"
        );
    }
}
