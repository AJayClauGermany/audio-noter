//! What was said, and where two speech models disagree about it.

use serde::{Deserialize, Serialize};
use similar::{Algorithm, DiffOp, capture_diff_slices};

use crate::markdown::escape;

/// Sounds that people make while thinking. Models differ in whether they write them down.
pub(crate) const FILLERS: [&str; 9] = ["uh", "uhh", "uhm", "um", "umm", "erm", "hm", "hmm", "mhm"];

/// Someone who pauses for this long after a sentence starts a new paragraph.
const PARAGRAPH_PAUSE_MS: u32 = 1_500;

/// A spoken word, with the punctuation that belongs to it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Word {
    /// How it is written.
    pub text: String,
    /// When it starts, from the beginning of the recording.
    pub start_ms: u32,
    /// When it ends.
    pub end_ms: u32,
}

/// Everything that one model heard in a recording.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
pub struct Transcript {
    /// In the order in which they were said.
    pub words: Vec<Word>,
}

/// A part of a transcript that a second model confirmed or not.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
#[serde(tag = "_tag")]
pub enum Passage {
    /// Both models heard the same.
    Agreed {
        /// Never empty.
        words: Vec<Word>,
    },
    /// The models heard something different.
    Disputed {
        /// What the more accurate model heard. Empty if it heard nothing.
        words: Vec<Word>,
        /// What the other model heard. Empty if it heard nothing.
        alternative: String,
    },
}

/// A transcript in passages, which together contain each of its words once and in order.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
pub struct Comparison {
    /// In the order in which they were said.
    pub passages: Vec<Passage>,
}

impl Transcript {
    /// Joins what a model returned in parts of words. A space begins the next word, and can be a part
    /// of its own: "at", " ", "8".
    #[must_use]
    pub fn from_parts(parts: impl IntoIterator<Item = Word>) -> Self {
        let mut words: Vec<Word> = Vec::new();
        let mut begins_word = true;
        for part in parts {
            begins_word |= part.text.starts_with(char::is_whitespace);
            let ends_word = part.text.ends_with(char::is_whitespace);
            let text = part.text.trim();
            if text.is_empty() {
                continue;
            }
            match words.last_mut() {
                Some(word) if !begins_word => {
                    word.text.push_str(text);
                    word.end_ms = part.end_ms;
                }
                Some(_) | None => words.push(Word {
                    text: text.to_owned(),
                    ..part
                }),
            }
            begins_word = ends_word;
        }
        Self { words }
    }

    /// A transcript of text whose timing is not known.
    #[must_use]
    pub fn untimed(text: &str) -> Self {
        let words = text.split_whitespace().map(|word| Word {
            text: word.to_owned(),
            start_ms: 0,
            end_ms: 0,
        });
        Self {
            words: words.collect(),
        }
    }

    /// Splits this transcript into what another model heard as well, and what it did not.
    ///
    /// Only words count: not their punctuation, capitals or hyphens, nor sounds like "um".
    #[must_use]
    #[tracing::instrument(skip_all)]
    pub fn compare(&self, other: &Self) -> Comparison {
        let ours = Heard::new(&self.words);
        let theirs = Heard::new(&other.words);
        let mut passages = Passages::default();
        // Nothing but sounds like "um", which no comparison would return.
        if ours.keys.is_empty() {
            passages.agree(&self.words);
        }

        for operation in capture_diff_slices(Algorithm::Myers, &theirs.keys, &ours.keys) {
            let words = ours.words(operation.new_range());
            match operation {
                DiffOp::Equal { .. } => passages.agree(words),
                DiffOp::Delete { .. } | DiffOp::Insert { .. } | DiffOp::Replace { .. } => {
                    let same_letters = ours.letters(operation.new_range())
                        == theirs.letters(operation.old_range());
                    if same_letters {
                        passages.agree(words);
                    } else {
                        passages.dispute(words, theirs.words(operation.old_range()));
                    }
                }
            }
        }
        Comparison {
            passages: passages.0,
        }
    }

    /// The text of a note, in Markdown. A pause between sentences starts a paragraph.
    #[must_use]
    pub fn to_markdown(&self) -> String {
        let mut text = String::new();
        let mut previous: Option<&Word> = None;
        for word in &self.words {
            if let Some(previous) = previous {
                let pause = word.start_ms.saturating_sub(previous.end_ms);
                let is_new_paragraph =
                    pause >= PARAGRAPH_PAUSE_MS && previous.text.ends_with(['.', '?', '!']);
                text.push_str(if is_new_paragraph { "\n\n" } else { " " });
            }
            text.push_str(&escape(&word.text));
            previous = Some(word);
        }
        text
    }
}

/// The words of a transcript that can be compared.
struct Heard<'a> {
    all: &'a [Word],
    /// What each compared word sounds like.
    keys: Vec<String>,
    /// Where each compared word is in `all`.
    positions: Vec<usize>,
}

impl<'a> Heard<'a> {
    fn new(all: &'a [Word]) -> Self {
        let (positions, keys) = all
            .iter()
            .map(|word| key(&word.text))
            .enumerate()
            .filter(|(_, key)| !key.is_empty() && !FILLERS.contains(&key.as_str()))
            .unzip();
        Self {
            all,
            keys,
            positions,
        }
    }

    /// These words, with everything that was left out after each of them.
    fn words(&self, range: std::ops::Range<usize>) -> &'a [Word] {
        if range.is_empty() {
            return &[];
        }
        let position = |index: usize| self.positions.get(index).copied();
        // What was left out before the first word belongs to it.
        let start = if range.start == 0 {
            0
        } else {
            position(range.start).unwrap_or(self.all.len())
        };
        let end = position(range.end).unwrap_or(self.all.len());
        self.all.get(start..end).unwrap_or_default()
    }

    fn letters(&self, range: std::ops::Range<usize>) -> String {
        self.keys.get(range).unwrap_or_default().concat()
    }
}

/// The passages so far. Neighbours always differ in kind.
#[derive(Default)]
struct Passages(Vec<Passage>);

impl Passages {
    fn agree(&mut self, more: &[Word]) {
        if let Some(Passage::Agreed { words }) = self.0.last_mut() {
            words.extend_from_slice(more);
        } else if !more.is_empty() {
            self.0.push(Passage::Agreed {
                words: more.to_vec(),
            });
        }
    }

    fn dispute(&mut self, more: &[Word], theirs: &[Word]) {
        let heard = join(theirs);
        if let Some(Passage::Disputed { words, alternative }) = self.0.last_mut() {
            words.extend_from_slice(more);
            if !alternative.is_empty() && !heard.is_empty() {
                alternative.push(' ');
            }
            alternative.push_str(&heard);
        } else {
            self.0.push(Passage::Disputed {
                words: more.to_vec(),
                alternative: heard,
            });
        }
    }
}

fn join(words: &[Word]) -> String {
    let texts: Vec<_> = words.iter().map(|word| word.text.as_str()).collect();
    texts.join(" ")
}

/// Models write small numbers either way.
const NUMBERS: [&str; 13] = [
    "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
    "eleven", "twelve",
];

/// What a word sounds like, whatever its capitals and punctuation.
pub(crate) fn key(word: &str) -> String {
    let letters: String = word
        .chars()
        .filter(|character| character.is_alphanumeric())
        .flat_map(char::to_lowercase)
        .collect();
    NUMBERS
        .iter()
        .position(|number| *number == letters)
        .map_or(letters, |number| number.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn compare(checked: &str, draft: &str) -> Vec<Passage> {
        Transcript::untimed(checked)
            .compare(&Transcript::untimed(draft))
            .passages
    }

    fn agreed(text: &str) -> Passage {
        Passage::Agreed {
            words: Transcript::untimed(text).words,
        }
    }

    fn disputed(text: &str, alternative: &str) -> Passage {
        Passage::Disputed {
            words: Transcript::untimed(text).words,
            alternative: alternative.to_owned(),
        }
    }

    #[test]
    fn marks_only_the_words_that_differ() {
        assert_eq!(
            compare("Meet Zoë at eight.", "meet Zoe at eight"),
            [agreed("Meet"), disputed("Zoë", "Zoe"), agreed("at eight.")]
        );
    }

    #[test]
    fn ignores_how_the_same_words_are_written() {
        for (checked, draft) in [
            ("Well, it's a follow-up.", "well its a follow up"),
            ("So we wait.", "So, um, we wait"),
            ("Uh, so we wait.", "so we wait"),
            ("Four of twelve.", "4 of 12"),
        ] {
            assert_eq!(compare(checked, draft), [agreed(checked)]);
        }
    }

    #[test]
    fn shows_what_only_one_model_heard() {
        assert_eq!(
            compare("do not go", "do go"),
            [agreed("do"), disputed("not", ""), agreed("go")]
        );
        assert_eq!(
            compare("do go", "do not go"),
            [agreed("do"), disputed("", "not"), agreed("go")]
        );
    }

    /// Tries every pair of transcripts of up to four words out of three, one of which is only a
    /// sound. That covers every order in which words can agree, differ or be missing. See GEN-006.
    #[test]
    fn never_loses_a_word_of_the_checked_transcript() {
        let mut texts = vec![String::new()];
        for start in 0..40 {
            for word in ["yes", "no", "um"] {
                texts.push(format!("{} {word}", texts[start]).trim().to_owned());
            }
        }
        assert_eq!(texts.len(), 121);
        for checked in &texts {
            for draft in &texts {
                let passages = compare(checked, draft);
                let words: Vec<_> = passages
                    .iter()
                    .flat_map(|passage| match passage {
                        Passage::Agreed { words } | Passage::Disputed { words, .. } => words,
                    })
                    .map(|word| word.text.as_str())
                    .collect();
                assert_eq!(&words.join(" "), checked, "compared with {draft:?}");
                assert!(
                    !passages
                        .windows(2)
                        .any(|pair| std::mem::discriminant(&pair[0])
                            == std::mem::discriminant(&pair[1])),
                    "{passages:?}"
                );
            }
        }
    }

    #[test]
    fn a_pause_after_a_sentence_starts_a_paragraph() {
        let word = |text: &str, start_ms, end_ms| Word {
            text: text.to_owned(),
            start_ms,
            end_ms,
        };
        let transcript = Transcript {
            words: vec![
                word("One", 0, 400),
                word("thing.", 2_500, 3_000),
                word("Another.", 4_499, 5_000),
                word("*Done*", 6_500, 7_000),
            ],
        };
        assert_eq!(
            transcript.to_markdown(),
            "One thing. Another.\n\n\\*Done\\*"
        );
    }

    #[test]
    fn joins_parts_of_words() {
        let parts = [
            (" fe", 0, 80),
            ("llow", 80, 160),
            (" at", 160, 200),
            (" ", 240, 240),
            ("8", 240, 400),
            (".", 400, 410),
        ];
        let transcript = Transcript::from_parts(parts.map(|(text, start_ms, end_ms)| Word {
            text: text.to_owned(),
            start_ms,
            end_ms,
        }));
        let words: Vec<_> = transcript
            .words
            .iter()
            .map(|word| (word.text.as_str(), word.start_ms, word.end_ms))
            .collect();
        assert_eq!(
            words,
            [("fellow", 0, 160), ("at", 160, 200), ("8.", 240, 410)]
        );
    }
}
