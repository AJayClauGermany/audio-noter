//! Finding notes again: the list, grouped by date, and what a search shows of them.

use serde::{Deserialize, Serialize};

use crate::markdown::{Line, escape, recording_id};

const MINUTE: i64 = 60;
const DAY: i64 = 24 * 60 * MINUTE;

/// Longest text below a title, in characters.
const PREVIEW_LENGTH: usize = 120;

/// How much a preview shows before the first match, in characters.
const PREVIEW_LEAD: usize = 12;

/// What the list needs to know about a recording.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
pub struct Said {
    /// Identifies it.
    pub id: String,
    /// What the person called it. Empty if they did not.
    pub name: String,
    /// A shorter version of what was said, in Markdown.
    pub summary: Option<String>,
    /// Everything that was said.
    pub spoken: String,
}

/// What the list needs to know about a note.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
#[serde(rename_all = "camelCase")]
pub struct NoteSummary {
    /// Identifies it.
    pub id: String,
    /// What it says, in Markdown, with a line for each recording.
    pub body: String,
    /// Its recordings, even if they are not in the body.
    pub recordings: Vec<Said>,
    /// The folder it is in, if any.
    pub folder: Option<String>,
    /// Whether it stays at the top.
    pub is_pinned: bool,
    /// When it last changed, in seconds since 1970.
    pub changed_at: u32,
}

/// What to list.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Browse {
    /// All notes, in any order.
    pub notes: Vec<NoteSummary>,
    /// Only notes in this folder, or all.
    pub folder: Option<String>,
    /// Only notes that contain all of these words, or parts of words. Blank for all.
    pub search: String,
    /// The current time, in seconds since 1970.
    pub now: u32,
    /// How far local time is ahead of UTC.
    pub utc_offset_minutes: i32,
}

/// What the notes of a section have in common.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
pub enum Period {
    /// Kept at the top, whenever they changed.
    Pinned,
    /// Changed today.
    Today,
    /// Changed yesterday.
    Yesterday,
    /// Changed in the seven days before today, except yesterday.
    LastWeek,
    /// Changed in the thirty days before today, except the last seven.
    LastMonth,
    /// Changed before that.
    Earlier,
}

/// Some text, and whether the search found it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
#[serde(rename_all = "camelCase")]
pub struct Fragment {
    /// The text.
    pub text: String,
    /// Whether it is one of the words searched for.
    pub is_match: bool,
}

/// A note in the list.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
pub struct Entry {
    /// The note.
    pub id: String,
    /// Its first line. Empty if it has no text.
    pub title: Vec<Fragment>,
    /// What follows the title, or where the search found something.
    pub preview: Vec<Fragment>,
}

/// Notes of the same period, with the newest first.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
pub struct Section {
    /// What they have in common.
    pub period: Period,
    /// Never empty.
    pub entries: Vec<Entry>,
}

/// The notes to show.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[cfg_attr(feature = "wasm", derive(tsify::Tsify))]
pub struct Listing {
    /// In the order of [`Period`].
    pub sections: Vec<Section>,
}

/// Lists the notes that match, by when they changed.
#[must_use]
#[tracing::instrument(skip_all)]
pub fn browse(request: Browse) -> Listing {
    let Browse {
        mut notes,
        folder,
        search,
        now,
        utc_offset_minutes,
    } = request;
    let terms: Vec<_> = search.split_whitespace().map(fold).collect();
    let period = |note: &NoteSummary| period(note, now, utc_offset_minutes);
    notes.retain(|note| folder.is_none() || note.folder == folder);
    notes.sort_by(|a, b| {
        (period(a).cmp(&period(b)))
            .then(b.changed_at.cmp(&a.changed_at))
            .then_with(|| a.id.cmp(&b.id))
    });

    let mut sections: Vec<Section> = Vec::new();
    for note in &notes {
        let Some(entry) = find(note, &terms) else {
            continue;
        };
        let period = period(note);
        match sections.last_mut() {
            Some(section) if section.period == period => section.entries.push(entry),
            _ => sections.push(Section {
                period,
                entries: vec![entry],
            }),
        }
    }
    Listing { sections }
}

fn period(note: &NoteSummary, now: u32, utc_offset_minutes: i32) -> Period {
    if note.is_pinned {
        return Period::Pinned;
    }
    let day = |time: u32| {
        let local = i64::from(utc_offset_minutes)
            .saturating_mul(MINUTE)
            .saturating_add(i64::from(time));
        local.div_euclid(DAY)
    };
    match day(now).saturating_sub(day(note.changed_at)) {
        // Clocks may differ between devices, so "tomorrow" is today.
        ..=0 => Period::Today,
        1 => Period::Yesterday,
        2..=7 => Period::LastWeek,
        8..=30 => Period::LastMonth,
        31.. => Period::Earlier,
    }
}

/// Every line that someone reads in a note, with the name and the text of a recording where its
/// card is. `recording` finds both, the text in Markdown.
pub(crate) fn readable<'a>(
    body: &'a str,
    recording: impl Fn(&str) -> Option<(&'a str, String)>,
) -> impl Iterator<Item = String> {
    body.lines()
        .flat_map(move |line| {
            let Some(id) = recording_id(line) else {
                return vec![Line::new(line).plain()];
            };
            recording(id).map_or_else(Vec::new, |(name, text)| {
                let text = text.lines().map(|line| Line::new(line).plain());
                std::iter::once(name.trim().to_owned())
                    .chain(text)
                    .collect()
            })
        })
        .filter(|line| !line.is_empty())
}

/// The entry of a note that contains all terms.
fn find(note: &NoteSummary, terms: &[Vec<char>]) -> Option<Entry> {
    let mut lines = readable(&note.body, |id| {
        let said = note.recordings.iter().find(|said| said.id == id)?;
        let text = said.summary.clone();
        Some((
            said.name.as_str(),
            text.unwrap_or_else(|| escape(&said.spoken)),
        ))
    });
    let title = Text::new(&lines.next().unwrap_or_default());
    let rest = Text::new(&lines.collect::<Vec<_>>().join(" "));
    let spoken: Vec<_> = note
        .recordings
        .iter()
        .flat_map(|said| [&said.name, &said.spoken])
        .map(String::as_str)
        .collect();
    let spoken = Text::new(&spoken.join(" "));

    let texts = [&title, &rest, &spoken];
    if !terms
        .iter()
        .all(|term| texts.iter().any(|text| text.find(term).is_some()))
    {
        return None;
    }
    // A summary leaves words out, and a recording may have been taken out of the text.
    let is_only_spoken = terms
        .iter()
        .any(|term| title.find(term).is_none() && rest.find(term).is_none());
    let preview = if is_only_spoken { &spoken } else { &rest };
    Some(Entry {
        id: note.id.clone(),
        title: title.excerpt(terms),
        preview: preview.excerpt(terms),
    })
}

/// Text that can be searched whatever its capitals.
struct Text {
    characters: Vec<char>,
    /// As many as in `characters`.
    folded: Vec<char>,
}

/// Replaces capitals, one character by one, so that positions stay the same.
fn fold(text: &str) -> Vec<char> {
    text.chars()
        .map(|character| character.to_lowercase().next().unwrap_or(character))
        .collect()
}

impl Text {
    fn new(text: &str) -> Self {
        Self {
            characters: text.chars().collect(),
            folded: fold(text),
        }
    }

    fn find(&self, term: &[char]) -> Option<usize> {
        self.folded
            .windows(term.len().max(1))
            .position(|window| window == term)
    }

    /// The part around the first match, or the beginning.
    fn excerpt(&self, terms: &[Vec<char>]) -> Vec<Fragment> {
        let first = terms.iter().filter_map(|term| self.find(term)).min();
        let start = match first {
            Some(first) if first > PREVIEW_LEAD => {
                self.word_start(first.saturating_sub(PREVIEW_LEAD))
            }
            Some(_) | None => 0,
        };
        let is_match = |index: usize| {
            terms.iter().any(|term| {
                let earliest = index.saturating_add(1).saturating_sub(term.len());
                (earliest..=index).any(|at| {
                    let end = at.saturating_add(term.len());
                    self.folded.get(at..end) == Some(term.as_slice())
                })
            })
        };

        let mut fragments: Vec<Fragment> = Vec::new();
        if start > 0 {
            fragments.push(Fragment {
                text: "…".to_owned(),
                is_match: false,
            });
        }
        let visible = self.characters.iter().enumerate();
        for (index, character) in visible.skip(start).take(PREVIEW_LENGTH) {
            let is_match = is_match(index);
            match fragments.last_mut() {
                Some(last) if last.is_match == is_match => last.text.push(*character),
                _ => fragments.push(Fragment {
                    text: character.to_string(),
                    is_match,
                }),
            }
        }
        fragments
    }

    /// Where the word at this position begins.
    fn word_start(&self, position: usize) -> usize {
        self.characters
            .get(..position)
            .and_then(|before| before.iter().rposition(|character| *character == ' '))
            .map_or(0, |space| space.saturating_add(1))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 27 December 2026, 00:30 in Berlin, which is still the day before in UTC.
    const NOW: u32 = 1_798_327_800;

    fn note(id: &str, body: &str, changed_at: u32) -> NoteSummary {
        NoteSummary {
            id: id.to_owned(),
            body: body.to_owned(),
            recordings: Vec::new(),
            folder: None,
            is_pinned: false,
            changed_at,
        }
    }

    fn list(notes: Vec<NoteSummary>, search: &str) -> Vec<Section> {
        browse(Browse {
            notes,
            folder: None,
            search: search.to_owned(),
            now: NOW,
            utc_offset_minutes: 60,
        })
        .sections
    }

    fn ids(sections: &[Section]) -> Vec<(Period, Vec<&str>)> {
        sections
            .iter()
            .map(|section| {
                let ids = section.entries.iter().map(|entry| entry.id.as_str());
                (section.period, ids.collect())
            })
            .collect()
    }

    fn marked(fragments: &[Fragment]) -> String {
        fragments
            .iter()
            .map(|fragment| match fragment {
                Fragment {
                    text,
                    is_match: true,
                } => format!("[{text}]"),
                Fragment { text, .. } => text.clone(),
            })
            .collect()
    }

    #[test]
    fn groups_by_local_days_with_the_newest_first() {
        const HOUR: u32 = 60 * 60;
        let mut pinned = note("pinned", "", 0);
        pinned.is_pinned = true;
        let sections = list(
            vec![
                note("long ago", "", 0),
                note("31 days", "", NOW - 31 * 24 * HOUR),
                note("30 days", "", NOW - 30 * 24 * HOUR),
                note("7 days", "", NOW - 7 * 24 * HOUR),
                note("an hour", "", NOW - HOUR),
                note("minutes", "", NOW - 600),
                note("ahead", "", NOW + 48 * HOUR),
                pinned,
            ],
            "",
        );
        assert_eq!(
            ids(&sections),
            [
                (Period::Pinned, vec!["pinned"]),
                (Period::Today, vec!["ahead", "minutes"]),
                (Period::Yesterday, vec!["an hour"]),
                (Period::LastWeek, vec!["7 days"]),
                (Period::LastMonth, vec!["30 days"]),
                (Period::Earlier, vec!["31 days", "long ago"]),
            ]
        );
    }

    #[test]
    fn shows_only_the_chosen_folder() {
        let mut work = note("work", "", NOW);
        work.folder = Some("Work".to_owned());
        let request = Browse {
            notes: vec![work, note("other", "", NOW)],
            folder: Some("Work".to_owned()),
            search: String::new(),
            now: NOW,
            utc_offset_minutes: 0,
        };
        assert_eq!(
            ids(&browse(request).sections),
            [(Period::Today, vec!["work"])]
        );
    }

    #[test]
    fn the_first_line_is_the_title() {
        let sections = list(vec![note("a", "\n# **Plan**\n\n- one\n- two", NOW)], "");
        let entry = &sections[0].entries[0];
        assert_eq!(marked(&entry.title), "Plan");
        assert_eq!(marked(&entry.preview), "one two");
    }

    #[test]
    fn finds_notes_with_all_words_in_any_order() {
        let notes = vec![
            note("both", "Zoë\nWe **call** her", NOW),
            note("one", "We call Ada", NOW),
        ];
        let sections = list(notes, "CALL zoë");
        assert_eq!(ids(&sections), [(Period::Today, vec!["both"])]);
        let entry = &sections[0].entries[0];
        assert_eq!(marked(&entry.title), "[Zoë]");
        assert_eq!(marked(&entry.preview), "We [call] her");
    }

    fn said(id: &str, name: &str, summary: Option<&str>, spoken: &str) -> Said {
        Said {
            id: id.to_owned(),
            name: name.to_owned(),
            summary: summary.map(str::to_owned),
            spoken: spoken.to_owned(),
        }
    }

    #[test]
    fn finds_what_was_said_but_is_not_shown() {
        let spoken = format!("{}then the dentist called", "and so on ".repeat(20));
        let mut summarized = note("a", "Short\n\n![](recording:r)", NOW);
        summarized.recordings = vec![said("r", "", Some("A **call**"), &spoken)];
        let sections = list(vec![summarized.clone()], "dentist");
        assert_eq!(
            marked(&sections[0].entries[0].preview),
            "…on then the [dentist] called"
        );
        let sections = list(vec![summarized], "call");
        assert_eq!(marked(&sections[0].entries[0].preview), "A [call]");
    }

    #[test]
    fn a_note_with_only_a_recording_is_called_like_it() {
        let titles = |name| {
            let mut only = note("a", "![](recording:r)\n\n![](recording:gone)", NOW);
            only.recordings = vec![said("r", name, None, "Call *Ada*")];
            let sections = list(vec![only], "");
            let entry = &sections[0].entries[0];
            (marked(&entry.title), marked(&entry.preview))
        };
        assert_eq!(titles(" "), ("Call *Ada*".to_owned(), String::new()));
        assert_eq!(titles("Plan"), ("Plan".to_owned(), "Call *Ada*".to_owned()));
    }
}
