//! Cleaning up spoken text without a language model.

use crate::{
    markdown::Line,
    transcript::{FILLERS, key},
};

/// Words that nobody says twice on purpose. Others may be: "very very", "no, no", "had had".
const NEVER_TWICE: [&str; 26] = [
    "a", "an", "and", "are", "as", "at", "but", "by", "for", "from", "i", "if", "in", "is", "it",
    "my", "of", "on", "or", "our", "the", "to", "we", "with", "you", "your",
];

const SENTENCE_ENDS: [char; 3] = ['.', '?', '!'];

/// Removes sounds like "um" and words said twice by accident, and repairs the sentences.
///
/// Changes nothing else, and keeps headings, lists and paragraphs.
#[must_use]
#[tracing::instrument(skip_all)]
pub fn tidy(markdown: &str) -> String {
    let lines: Vec<_> = markdown
        .split('\n')
        .map(|line| {
            let line = Line::new(line);
            format!("{}{}", line.marker, tidy_text(line.text))
        })
        .collect();
    lines.join("\n")
}

fn tidy_text(text: &str) -> String {
    let mut kept: Vec<String> = Vec::new();
    // Whether the last removed word began a sentence, which the next one then has to.
    let mut begins_sentence = false;
    for word in text.split_whitespace() {
        let key = key(word);
        if FILLERS.contains(&key.as_str()) {
            begins_sentence |= word.starts_with(char::is_uppercase);
            end_sentence_like(&mut kept, word);
        } else if NEVER_TWICE.contains(&key.as_str())
            && kept
                .last()
                .is_some_and(|last| last.to_lowercase() == key && is_only_letters(last))
        {
            // The second one may carry punctuation: "is it it?"
            if let Some(last) = kept.last_mut() {
                let first = last.chars().next();
                *last = first
                    .into_iter()
                    .chain(word.chars().skip(1))
                    .collect::<String>();
            }
        } else if begins_sentence {
            kept.push(capitalize(word));
            begins_sentence = false;
        } else {
            kept.push(word.to_owned());
        }
    }
    kept.join(" ")
}

/// Keeps the end of a sentence when its last word goes: "So we wait, um." ends after "wait".
fn end_sentence_like(kept: &mut [String], removed: &str) {
    if let Some(end) = removed.chars().last().filter(|c| SENTENCE_ENDS.contains(c))
        && let Some(last) = kept.last_mut()
        && !last.ends_with(SENTENCE_ENDS)
    {
        let length = last.trim_end_matches([',', ';', ':', '-']).len();
        last.truncate(length);
        last.push(end);
    }
}

fn is_only_letters(word: &str) -> bool {
    word.chars().all(char::is_alphabetic)
}

fn capitalize(word: &str) -> String {
    let mut characters = word.chars();
    characters
        .next()
        .into_iter()
        .flat_map(char::to_uppercase)
        .chain(characters)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn removes_sounds_and_repairs_the_sentence() {
        for (spoken, tidied) in [
            ("Um, so we wait.", "So we wait."),
            ("I think, um, we should go.", "I think, we should go."),
            ("So we wait, um. Then we go.", "So we wait. Then we go."),
            ("Really? Uh... yes.", "Really? Yes."),
            ("Um.", ""),
        ] {
            assert_eq!(tidy(spoken), tidied, "{spoken:?}");
        }
    }

    #[test]
    fn removes_words_said_twice_by_accident() {
        assert_eq!(tidy("The the plan is is it it?"), "The plan is it?");
        for on_purpose in ["very very good", "no, no", "he had had it", "in, in total"] {
            assert_eq!(tidy(on_purpose), on_purpose);
        }
    }

    #[test]
    fn keeps_structure() {
        let markdown = "# Um, plan\n\n- [ ] um call Ada\n- **Um** wait\n\nDone.";
        assert_eq!(tidy(markdown), "# Plan\n\n- [ ] call Ada\n- wait\n\nDone.");
    }

    #[test]
    fn has_nothing_left_to_do_the_second_time() {
        let once = tidy("Um, the the uh the plan, um, is... is, uh, to to wait, uhm!");
        assert_eq!(tidy(&once), once);
    }
}
