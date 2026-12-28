//! Bringing a better transcript into a note that may have been edited since.

use std::ops::Range;

use serde::{Deserialize, Serialize};
use similar::{Algorithm, DiffOp, capture_diff_slices};

use crate::{Transcript, markdown::escape, transcript::key};

/// A note after its text was corrected.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
pub struct Correction {
    /// The note, in Markdown.
    pub body: String,
    /// How many corrections were left out, because the person had changed that part of the note.
    pub missed: u32,
}

/// Turns the text of `before` into that of `after` within a note, and keeps what the person
/// changed. If `before` is empty, `after` becomes a new paragraph at the end.
#[must_use]
#[tracing::instrument(skip_all)]
pub fn correct(body: &str, before: &Transcript, after: &Transcript) -> Correction {
    if before.words.is_empty() {
        let paragraphs = [body.trim_end(), &after.to_markdown()].map(str::to_owned);
        let paragraphs: Vec<_> = paragraphs.into_iter().filter(|it| !it.is_empty()).collect();
        return Correction {
            body: paragraphs.join("\n\n"),
            missed: 0,
        };
    }
    let old = before.to_markdown();
    if let Some((start, end)) = body.split_once(&old)
        && !end.contains(&old)
    {
        return Correction {
            body: format!("{start}{}{end}", after.to_markdown()),
            missed: 0,
        };
    }
    merge(body, &words(before), &words(after))
}

fn words(transcript: &Transcript) -> Vec<String> {
    let words = transcript.words.iter();
    words.map(|word| escape(&word.text)).collect()
}

/// Applies each difference between `before` and `after` where the note still has the words of
/// `before`, including the ones next to it.
fn merge(body: &str, before: &[String], after: &[String]) -> Correction {
    let note = Note::new(body);
    let note_words: Vec<_> = note.texts();
    let before_words: Vec<_> = before.iter().map(String::as_str).collect();
    let after_words: Vec<_> = after.iter().map(String::as_str).collect();

    // Where each word of `before` is in the note, even if it is formatted now.
    let mut places = vec![None; before.len()];
    for operation in capture_diff_slices(Algorithm::Myers, &keys(&before_words), &keys(&note_words))
    {
        if let DiffOp::Equal { .. } = operation {
            for (index, place) in operation.old_range().zip(operation.new_range()) {
                if let Some(slot) = places.get_mut(index) {
                    *slot = Some(place);
                }
            }
        }
    }

    let mut corrected = body.to_owned();
    let mut missed: u32 = 0;
    let operations = capture_diff_slices(Algorithm::Myers, &before_words, &after_words);
    // From the end, so that a change does not move the ones that follow.
    for operation in operations.into_iter().rev() {
        if let DiffOp::Equal { .. } = operation {
            continue;
        }
        let new_words = after_words.get(operation.new_range()).unwrap_or_default();
        let old_words = before_words.get(operation.old_range());
        match locate(&places, operation.old_range()) {
            Some(place) if note_words.get(place.clone()) == old_words => {
                let (range, text) = note.edit(place, &new_words.join(" "));
                corrected.replace_range(range, &text);
            }
            _ => missed = missed.saturating_add(1),
        }
    }
    Correction {
        body: corrected,
        missed,
    }
}

fn keys(words: &[&str]) -> Vec<String> {
    words.iter().map(|word| key(word)).collect()
}

/// Which words of the note these words of the transcript are. None if one of
/// them or their neighbours is not where it was.
fn locate(places: &[Option<usize>], range: Range<usize>) -> Option<Range<usize>> {
    let first = range.start.saturating_sub(1);
    let last = range.end.saturating_add(1).min(places.len());
    let found: Vec<usize> = places
        .get(first..last)?
        .iter()
        .copied()
        .collect::<Option<_>>()?;
    let is_together = found
        .windows(2)
        .all(|pair| matches!(pair, [a, b] if a.checked_add(1) == Some(*b)));
    if !is_together {
        return None;
    }
    let start = found
        .first()?
        .checked_add(range.start.saturating_sub(first))?;
    Some(start..start.checked_add(range.len())?)
}

/// The words of a note, and where they are.
struct Note<'a> {
    body: &'a str,
    words: Vec<Range<usize>>,
}

impl<'a> Note<'a> {
    fn new(body: &'a str) -> Self {
        let mut words = Vec::new();
        let mut end = 0_usize;
        for piece in body.split_inclusive(char::is_whitespace) {
            let start = end;
            end = end.saturating_add(piece.len());
            let word = piece.trim_end();
            if !word.is_empty() {
                words.push(start..start.saturating_add(word.len()));
            }
        }
        Self { body, words }
    }

    fn texts(&self) -> Vec<&'a str> {
        let ranges = self.words.iter();
        ranges
            .map(|range| self.body.get(range.clone()).unwrap_or_default())
            .collect()
    }

    /// What to replace with what, so that these words become `text`. Takes a space away with the
    /// last word, or adds one, but leaves paragraphs alone.
    fn edit(&self, words: Range<usize>, text: &str) -> (Range<usize>, String) {
        let end_of = |index: Option<usize>| Some(self.words.get(index?)?.end);
        let previous = end_of(words.start.checked_sub(1));
        let next = self.words.get(words.end).map(|next| next.start);
        let start = self.words.get(words.start).map(|first| first.start);
        let end = end_of(words.end.checked_sub(1));

        match (words.is_empty(), previous, next, start, end) {
            (true, Some(previous), ..) => (previous..previous, format!(" {text}")),
            (true, None, Some(next), ..) => (next..next, format!("{text} ")),
            (false, previous, next, Some(start), Some(end)) if text.is_empty() => {
                let is_same_line = |range: &Range<usize>| {
                    self.body
                        .get(range.clone())
                        .is_some_and(|gap| !gap.contains('\n'))
                };
                let after = next.map(|next| end..next).filter(is_same_line);
                let before = previous
                    .map(|previous| previous..start)
                    .filter(is_same_line);
                let range = match (after, before) {
                    (Some(after), _) => start..after.end,
                    (None, Some(before)) => before.start..end,
                    (None, None) => start..end,
                };
                (range, String::new())
            }
            (false, _, _, Some(start), Some(end)) => (start..end, text.to_owned()),
            _ => (self.body.len()..self.body.len(), text.to_owned()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn corrected(body: &str, before: &str, after: &str) -> (String, u32) {
        let correction = correct(
            body,
            &Transcript::untimed(before),
            &Transcript::untimed(after),
        );
        (correction.body, correction.missed)
    }

    fn fixed(body: &str) -> (String, u32) {
        (body.to_owned(), 0)
    }

    #[test]
    fn adds_the_first_transcript_as_a_paragraph() {
        assert_eq!(corrected("", "", "Hello."), fixed("Hello."));
        assert_eq!(
            corrected("# Plan\n", "", "Hello."),
            fixed("# Plan\n\nHello.")
        );
        assert_eq!(corrected("# Plan", "", ""), fixed("# Plan"));
    }

    #[test]
    fn leaves_other_text_and_paragraphs_alone() {
        assert_eq!(
            corrected(
                "# Plan\n\nMeat at ate.\n\nBring it.",
                "Meat at ate.",
                "Meet at 8."
            ),
            fixed("# Plan\n\nMeet at 8.\n\nBring it.")
        );
        assert_eq!(
            corrected(
                "One.\n\nUm two.\n\nThree **four**",
                "One. Um two. Three four",
                "One. two. Three four"
            ),
            fixed("One.\n\ntwo.\n\nThree **four**")
        );
        assert_eq!(
            corrected(
                "One two um.\n\n**Three** four",
                "One two um. Three four",
                "One two Three four"
            ),
            fixed("One two\n\n**Three** four")
        );
    }

    #[test]
    fn keeps_what_the_person_changed() {
        assert_eq!(
            corrected(
                "Meet Zoë at the *old* bridge at ate.",
                "Meat Zoe at the bridge at ate.",
                "Meet Zoey at the bridge at 8."
            ),
            ("Meet Zoë at the *old* bridge at 8.".to_owned(), 1)
        );
    }

    /// Tries every pair of transcripts of up to three words out of three, after the person added a
    /// word in every place. That covers every order in which words can be changed, added and
    /// removed next to an edit. See GEN-006.
    #[test]
    fn never_loses_an_edit_and_says_when_a_correction_is_missing() {
        let mut texts = vec![String::new()];
        for start in 0..13 {
            for word in ["a", "b", "c"] {
                texts.push(format!("{} {word}", texts[start]).trim().to_owned());
            }
        }
        assert_eq!(texts.len(), 40);
        for before in texts.iter().skip(1) {
            let spoken: Vec<_> = before.split(' ').collect();
            for position in 0..=spoken.len() {
                let mut edited = spoken.clone();
                edited.insert(position, "MINE");
                let body = edited.join(" ");
                for after in &texts {
                    let (result, missed) = corrected(&body, before, after);
                    let rest: Vec<_> = result.split(' ').filter(|it| *it != "MINE").collect();
                    assert_eq!(result.matches("MINE").count(), 1, "{body:?} to {after:?}");
                    if missed == 0 {
                        assert_eq!(&rest.join(" "), after, "{body:?} became {result:?}");
                    }
                }
            }
        }
    }
}
