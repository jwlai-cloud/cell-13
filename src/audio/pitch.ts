/** Semitone offsets of the A minor pentatonic scale within one octave. */
export const PENTATONIC_SEMITONES: readonly number[] = [0, 3, 5, 7, 10];

/** Default root: A2, in Hz. */
export const ROOT_FREQUENCY = 110;

/**
 * Maps a Cell value (0 to 999) to a frequency on the minor pentatonic scale.
 * Pure and deterministic; no WebAudio. Values outside 0 to 999 are clamped,
 * and non-finite values map to the root.
 */
export function valueToFrequency(value: number, root: number = ROOT_FREQUENCY): number {
  const clamped = Number.isFinite(value) ? Math.min(999, Math.max(0, Math.trunc(value))) : 0;
  const step = Math.floor((clamped * 20) / 1000);
  const degree = step % PENTATONIC_SEMITONES.length;
  const octave = Math.floor(step / PENTATONIC_SEMITONES.length);
  const semitone = PENTATONIC_SEMITONES[degree]! + 12 * octave;
  return root * Math.pow(2, semitone / 12);
}
