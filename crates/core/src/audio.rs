//! Sound as the speech models want it: one channel, 16,000 samples a second.

/// Samples in one second of sound.
pub const SAMPLE_RATE: u32 = 16_000;

/// How many bars the waveform of a recording has at most.
const WAVEFORM_BARS: usize = 160;

/// Everything quieter than this counts as silence, in decibels below the loudest possible sound.
const SILENCE_DECIBELS: f32 = 60.0;

/// The [`loudness`] below which nobody can be heard.
const SILENT: u8 = 10;

/// Samples in a fifth of a second, which is about the pause between two words.
const MOMENT: usize = 3_200;

/// Length of the header that [`wav_header`] writes.
pub const WAV_HEADER_LENGTH: u32 = 44;

/// The bytes are not a WAV file as a [`Tape`](crate::Tape) makes it.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
#[error("this is not a WAV file with one channel of 16-bit samples at {SAMPLE_RATE} Hz")]
pub struct NotOurWav;

/// The header of a WAV file with this many samples. The samples follow, from [`encode_pcm`].
#[must_use]
pub fn wav_header(samples: u32) -> Vec<u8> {
    let data = samples.saturating_mul(2);
    let mut header = Vec::with_capacity(44);
    header.extend_from_slice(b"RIFF");
    header.extend_from_slice(&data.saturating_add(WAV_HEADER_LENGTH - 8).to_le_bytes());
    header.extend_from_slice(b"WAVEfmt ");
    header.extend_from_slice(&16_u32.to_le_bytes());
    header.extend_from_slice(&1_u16.to_le_bytes()); // uncompressed
    header.extend_from_slice(&1_u16.to_le_bytes()); // channels
    header.extend_from_slice(&SAMPLE_RATE.to_le_bytes());
    header.extend_from_slice(&(SAMPLE_RATE * 2).to_le_bytes()); // bytes in a second
    header.extend_from_slice(&2_u16.to_le_bytes()); // bytes in a sample
    header.extend_from_slice(&16_u16.to_le_bytes()); // bits in a sample
    header.extend_from_slice(b"data");
    header.extend_from_slice(&data.to_le_bytes());
    header
}

/// Samples as the 16-bit numbers of a WAV file.
#[must_use]
pub fn encode_pcm(samples: &[f32]) -> Vec<u8> {
    samples
        .iter()
        .flat_map(|sample| {
            let scaled = (sample.clamp(-1.0, 1.0) * f32::from(i16::MAX)).round();
            #[expect(
                clippy::as_conversions,
                clippy::cast_possible_truncation,
                reason = "it was limited to what fits, and there is no other conversion"
            )]
            let number = scaled as i16;
            number.to_le_bytes()
        })
        .collect()
}

/// Reads a file that a [`Tape`](crate::Tape) made.
///
/// # Errors
///
/// Returns an error for anything else, including other kinds of WAV files.
pub fn decode_wav(file: &[u8]) -> Result<Vec<f32>, NotOurWav> {
    let (header, data) = file.split_at_checked(44).ok_or(NotOurWav)?;
    let samples = u32::try_from(data.len() / 2).map_err(|_error| NotOurWav)?;
    if header != wav_header(samples) {
        return Err(NotOurWav);
    }
    Ok(decode_pcm(data))
}

/// The samples that [`encode_pcm`] wrote.
#[must_use]
pub fn decode_pcm(data: &[u8]) -> Vec<f32> {
    let (numbers, _rest) = data.as_chunks();
    numbers
        .iter()
        .map(|number| f32::from(i16::from_le_bytes(*number)) / f32::from(i16::MAX))
        .collect()
}

/// How long this many samples last.
#[must_use]
pub fn duration_ms(samples: usize) -> u32 {
    let samples = u64::try_from(samples).unwrap_or(u64::MAX);
    let duration = samples
        .saturating_mul(1000)
        .div_euclid(u64::from(SAMPLE_RATE));
    u32::try_from(duration).unwrap_or(u32::MAX)
}

/// How loud these samples are together: 0 is silence and 100 as loud as possible.
///
/// Follows hearing, for which ten times the energy sounds about twice as loud.
#[must_use]
pub fn loudness(samples: &[f32]) -> u8 {
    let (sum, count) = samples.iter().fold((0.0_f32, 0.0_f32), |(sum, count), s| {
        (s.mul_add(*s, sum), count + 1.0)
    });
    if sum <= 0.0 {
        return 0;
    }
    let decibels = 10.0 * (sum / count).log10();
    let percent = (100.0 * (1.0 + decibels / SILENCE_DECIBELS)).clamp(0.0, 100.0);
    #[expect(
        clippy::as_conversions,
        clippy::cast_possible_truncation,
        clippy::cast_sign_loss,
        reason = "it was limited to what fits, and there is no other conversion"
    )]
    let percent = percent.round() as u8;
    percent
}

/// Whether nobody can have spoken here. Some models invent words for silence.
#[must_use]
pub fn is_silent(samples: &[f32]) -> bool {
    loudness(samples) < SILENT
}

/// Where a part of a recording should end that has at most this many samples: at the quietest
/// moment of its last third, so that no word is cut in two. At the end if everything fits.
#[must_use]
pub fn cut(samples: &[f32], most: usize) -> usize {
    if samples.len() <= most {
        return samples.len();
    }
    let earliest = most.saturating_sub(most.div_euclid(3));
    let energy = |moment: &[f32]| moment.iter().fold(0.0_f32, |sum, s| s.mul_add(*s, sum));
    samples
        .get(earliest..most)
        .unwrap_or_default()
        .as_chunks::<MOMENT>()
        .0
        .iter()
        .enumerate()
        .min_by(|(_, a), (_, b)| energy(*a).total_cmp(&energy(*b)))
        .map_or(most, |(index, _)| {
            index
                .saturating_mul(MOMENT)
                .saturating_add(MOMENT / 2)
                .saturating_add(earliest)
        })
}

/// Reduces the loudness of each moment to the few bars that fit on a screen, keeping the loudest.
#[must_use]
pub fn waveform(levels: &[u8]) -> Vec<u8> {
    let moments = levels.len().div_ceil(WAVEFORM_BARS).max(1);
    levels
        .chunks(moments)
        .map(|bar| bar.iter().copied().max().unwrap_or_default())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn encode_wav(samples: &[f32]) -> Vec<u8> {
        let mut file = wav_header(u32::try_from(samples.len()).unwrap());
        file.extend(encode_pcm(samples));
        file
    }

    /// Tries every number that a sample can be, which makes it a proof. See GEN-006.
    #[test]
    fn a_file_keeps_every_sample() {
        let samples: Vec<f32> = (-i16::MAX..=i16::MAX)
            .map(|number| f32::from(number) / f32::from(i16::MAX))
            .collect();
        assert_eq!(decode_wav(&encode_wav(&samples)), Ok(samples));
    }

    #[test]
    fn too_loud_samples_are_limited() {
        assert_eq!(encode_pcm(&[2.0, -2.0]), encode_pcm(&[1.0, -1.0]));
    }

    #[test]
    fn rejects_other_files() {
        assert_eq!(decode_wav(b"ID3"), Err(NotOurWav));
        let mut stereo = encode_wav(&[0.0; 4]);
        stereo[22] = 2;
        assert_eq!(decode_wav(&stereo), Err(NotOurWav));
        // The recording broke off before the header was completed.
        let mut unfinished = wav_header(0);
        unfinished.extend(encode_pcm(&[0.5; 4]));
        assert_eq!(decode_wav(&unfinished), Err(NotOurWav));
    }

    #[test]
    fn loudness_follows_hearing() {
        assert_eq!(loudness(&[]), 0);
        assert_eq!(loudness(&[0.0; 480]), 0);
        assert_eq!(loudness(&[0.0001; 480]), 0);
        assert_eq!(loudness(&[0.0316; 480]), 50);
        assert_eq!(loudness(&[-1.0; 480]), 100);
    }

    #[test]
    fn cuts_where_nobody_speaks() {
        let speech = |samples: usize| (0..samples).map(|_| 0.5);
        let second = 16_000;
        let samples: Vec<f32> = speech(25 * second)
            .chain((0..second).map(|_| 0.001))
            .chain(speech(10 * second))
            .collect();
        let end = cut(&samples, 30 * second);
        assert!((25 * second..26 * second).contains(&end));
        // Silence at the beginning would make the part needlessly short.
        assert!(cut(&samples[24 * second..], 9 * second) >= 6 * second);
        assert_eq!(cut(&samples[..second], second), second);
        assert_eq!(cut(&[0.0; 5], 3), 3);
    }

    #[test]
    fn hears_whether_someone_speaks() {
        assert!(is_silent(&[0.001; 480]));
        assert!(!is_silent(&[0.01; 480]));
    }

    #[test]
    fn a_waveform_fits_and_keeps_the_loudest_moments() {
        assert_eq!(waveform(&[]), Vec::<u8>::new());
        assert_eq!(waveform(&[1, 2, 3]), [1, 2, 3]);
        for length in 1..2_000 {
            let mut levels = vec![0; length];
            levels[length - 1] = 80;
            let bars = waveform(&levels);
            assert!(bars.len() <= WAVEFORM_BARS);
            assert_eq!(bars.last(), Some(&80));
        }
    }
}
