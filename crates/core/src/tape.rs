//! Sound as it arrives from a microphone, turned into what a recording keeps.

use std::f32::consts::PI;

use crate::audio::{SAMPLE_RATE, duration_ms, encode_pcm, loudness, wav_header, waveform};

/// Samples that share one measurement of loudness: 30 milliseconds.
const MOMENT: usize = 480;

/// How many waves the filter looks at, before and after each sample. More keep higher sounds.
const REACH: u32 = 16;

/// A microphone cannot have this many samples a second.
#[derive(Debug, Clone, Copy, PartialEq, Eq, thiserror::Error)]
#[error("sound cannot have {0} samples a second")]
pub struct ImpossibleRate(pub u32);

/// Writes down sound piece by piece, and remembers only how loud it was. The pieces themselves go
/// to a file, so that hours of sound need little memory.
#[derive(Debug, Clone)]
pub struct Tape {
    converter: Converter,
    samples: usize,
    levels: Vec<u8>,
}

impl Tape {
    /// For sound with this many samples a second.
    ///
    /// # Errors
    ///
    /// Returns an error for fewer than 4,000 or more than 768,000, which no microphone has.
    pub fn new(rate: u32) -> Result<Self, ImpossibleRate> {
        Ok(Self {
            converter: Converter::new(rate)?,
            samples: 0,
            levels: Vec::new(),
        })
    }

    /// Takes what was heard next. Returns what to add to the file, after its header.
    #[must_use]
    pub fn push(&mut self, heard: &[f32]) -> Vec<u8> {
        let samples = self.converter.convert(heard);
        self.samples = self.samples.saturating_add(samples.len());
        self.levels.extend(samples.chunks(MOMENT).map(loudness));
        encode_pcm(&samples)
    }

    /// How loud it was last.
    #[must_use]
    pub fn level(&self) -> u8 {
        self.levels.last().copied().unwrap_or_default()
    }

    /// The header of a file with everything so far.
    #[must_use]
    pub fn header(&self) -> Vec<u8> {
        wav_header(u32::try_from(self.samples).unwrap_or(u32::MAX))
    }

    /// How long everything so far lasts.
    #[must_use]
    pub fn duration_ms(&self) -> u32 {
        duration_ms(self.samples)
    }

    /// How loud each part was.
    #[must_use]
    pub fn waveform(&self) -> Vec<u8> {
        waveform(&self.levels)
    }
}

/// Changes how many samples a second has to [`SAMPLE_RATE`]. The result does not depend on where
/// the sound was cut into pieces.
#[derive(Debug, Clone)]
struct Converter {
    rate: u32,
    /// How much each sample around a place counts. One list for each place between two samples that
    /// can occur, which repeat.
    weights: Vec<Vec<f32>>,
    /// What is still needed, with silence before the beginning.
    waiting: Vec<f32>,
    /// Which weights come next.
    phase: usize,
}

impl Converter {
    fn new(rate: u32) -> Result<Self, ImpossibleRate> {
        if !(4_000..=768_000).contains(&rate) {
            return Err(ImpossibleRate(rate));
        }
        if rate == SAMPLE_RATE {
            return Ok(Self {
                rate,
                weights: vec![vec![1.0]],
                waiting: Vec::new(),
                phase: 0,
            });
        }
        // Sounds that are too high for the result have to go, or they come back as other sounds.
        let stretch = (to_f32(rate) / to_f32(SAMPLE_RATE)).max(1.0);
        let half = REACH.saturating_mul(rate.div_ceil(SAMPLE_RATE));
        let phases = SAMPLE_RATE.div_euclid(greatest_common_divisor(rate, SAMPLE_RATE).max(1));
        let weights = (0..phases)
            .map(|phase| {
                let place = to_f32(phase_of(phase, rate)) / to_f32(SAMPLE_RATE);
                let raw: Vec<f32> = (1..=half.saturating_mul(2))
                    .map(|sample| to_f32(sample) - to_f32(half) - place)
                    .map(|distance| weight(distance / stretch))
                    .collect();
                let sum: f32 = raw.iter().sum();
                raw.iter().map(|weight| weight / sum).collect()
            })
            .collect();
        let before = usize::try_from(half).unwrap_or(0).saturating_sub(1);
        Ok(Self {
            rate,
            weights,
            waiting: vec![0.0; before],
            phase: 0,
        })
    }

    fn convert(&mut self, heard: &[f32]) -> Vec<f32> {
        self.waiting.extend_from_slice(heard);
        let mut converted = Vec::new();
        let mut from: usize = 0;
        while let Some(weights) = self.weights.get(self.phase)
            && let Some(around) = self.waiting.get(from..from.saturating_add(weights.len()))
        {
            converted.push(around.iter().zip(weights).map(|(a, b)| a * b).sum());
            let phase = u32::try_from(self.phase).unwrap_or(0);
            let ahead = phase_of(phase, self.rate).saturating_add(self.rate) / SAMPLE_RATE;
            from = from.saturating_add(usize::try_from(ahead).unwrap_or(usize::MAX));
            self.phase = self.phase.saturating_add(1);
            if self.phase == self.weights.len() {
                self.phase = 0;
            }
        }
        self.waiting.drain(..from.min(self.waiting.len()));
        converted
    }
}

/// How far this result is behind a sample that was heard, in parts of [`SAMPLE_RATE`].
fn phase_of(phase: u32, rate: u32) -> u32 {
    let place = u64::from(phase).saturating_mul(u64::from(rate));
    u32::try_from(place.rem_euclid(u64::from(SAMPLE_RATE))).unwrap_or(0)
}

/// A wave that fades out, which keeps low sounds as they are and removes high ones.
fn weight(distance: f32) -> f32 {
    let reach = to_f32(REACH);
    if distance.abs() >= reach {
        return 0.0;
    }
    let fade = (PI * distance / reach).cos().mul_add(0.5, 0.5);
    // Slightly lower than what would fit, because the filter is not perfectly steep.
    let angle = PI * distance * 0.94;
    if angle.abs() < 1e-6 {
        fade
    } else {
        fade * angle.sin() / angle
    }
}

const fn greatest_common_divisor(a: u32, b: u32) -> u32 {
    match a.checked_rem(b) {
        None => a,
        Some(rest) => greatest_common_divisor(b, rest),
    }
}

#[expect(
    clippy::as_conversions,
    clippy::cast_precision_loss,
    reason = "every number here is below 16 million, which fits exactly"
)]
const fn to_f32(number: u32) -> f32 {
    number as f32
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A tone of this many waves a second.
    fn tone(waves: f32, rate: u32, samples: u32) -> Vec<f32> {
        (0..samples)
            .map(|sample| (2.0 * PI * waves * to_f32(sample) / to_f32(rate)).sin() * 0.8)
            .collect()
    }

    fn convert(rate: u32, pieces: impl IntoIterator<Item = Vec<f32>>) -> Vec<f32> {
        let mut converter = Converter::new(rate).unwrap();
        pieces
            .into_iter()
            .flat_map(|piece| converter.convert(&piece))
            .collect()
    }

    #[test]
    fn a_tone_stays_the_same_tone() {
        for rate in [
            8_000, 11_025, 16_000, 22_050, 24_000, 44_100, 48_000, 96_000,
        ] {
            let heard = convert(rate, [tone(440.0, rate, rate)]);
            assert!((15_900..=16_000).contains(&heard.len()), "{rate}");
            // The silence before the beginning counts in the first samples.
            for (at, (heard, expected)) in heard
                .iter()
                .zip(tone(440.0, 16_000, 16_000))
                .enumerate()
                .skip(50)
            {
                assert!((heard - expected).abs() < 0.005, "{rate}: {heard} at {at}");
            }
        }
    }

    #[test]
    fn sounds_that_are_too_high_do_not_come_back_as_others() {
        for waves in [9_500.0, 12_000.0, 15_560.0] {
            let heard = convert(48_000, [tone(waves, 48_000, 48_000)]);
            let loudest = heard.iter().skip(50).fold(0.0_f32, |a, b| a.max(b.abs()));
            assert!(loudest < 0.01, "{waves}: {loudest}");
        }
    }

    #[test]
    fn it_does_not_matter_where_the_sound_is_cut() {
        for rate in [8_000, 16_000, 44_100, 48_000] {
            let sound = tone(300.0, rate, 5_000);
            let whole = convert(rate, [sound.clone()]);
            for length in [1, 7, 128, 1_323] {
                let pieces = sound.chunks(length).map(<[f32]>::to_vec);
                assert_eq!(convert(rate, pieces), whole, "{rate} in pieces of {length}");
            }
        }
    }

    #[test]
    fn a_tape_makes_a_file_that_can_be_read() {
        let mut tape = Tape::new(48_000).unwrap();
        let mut file = tape.header();
        let mut sound = tone(440.0, 48_000, 24_000);
        sound.resize(48_000, 0.0);
        for piece in sound.chunks(1_440) {
            file.extend(tape.push(piece));
        }
        file.splice(..44, tape.header());
        let samples = crate::audio::decode_wav(&file).unwrap();
        assert_eq!(tape.duration_ms(), duration_ms(samples.len()));
        assert!((990..=1_000).contains(&tape.duration_ms()));
        assert_eq!(tape.level(), 0);
        assert!(tape.waveform().first().is_some_and(|level| *level > 90));
    }

    #[test]
    fn refuses_rates_that_no_microphone_has() {
        assert_eq!(Tape::new(0).unwrap_err(), ImpossibleRate(0));
        assert!(Tape::new(192_000).is_ok());
    }
}
