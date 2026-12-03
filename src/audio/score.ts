import { valueToFrequency } from './pitch';

/**
 * The Waltz score: pure data, no WebAudio. A natural minor, 3/4 time, 72 BPM, 12 bars.
 * `beat` is an absolute beat inside the 36-beat loop (bar * 3 + beat in bar).
 */
export type NoteEvent = {
  beat: number;
  hz: number;
  beats: number;
  peak: number;
  voice: 'melody' | 'bass' | 'bell';
};

export const BPM = 72;
export const BEATS_PER_BAR = 3;
export const BAR_COUNT = 12;
export const NOTE_PEAK = 0.05;
export const MUSIC_BUS_GAIN = 0.35;
export const MAX_LAYERS = 8;
export const MAX_NOTE_SECONDS = 2;
/** The melody never sounds more than this many notes at once. */
export const MAX_MELODY_VOICES = 2;
/** Layers sit on beats 0, 1 and 2 of the bar in rotation, so this many can share a beat. */
const LAYER_BEAT_SLOTS = BEATS_PER_BAR;

/** The calm Waltz or its haunted variation: the same 12 bars, one octave lower and slower. */
export type Variation = 'calm' | 'haunted';
export const HAUNTED_BPM = 54;
/** Frequency multiplier for the haunted variation: one octave down. */
export const HAUNTED_OCTAVE = 0.5;

export function secondsPerBeat(variation: Variation = 'calm'): number {
  return 60 / (variation === 'haunted' ? HAUNTED_BPM : BPM);
}
export function barSeconds(variation: Variation = 'calm'): number {
  return secondsPerBeat(variation) * BEATS_PER_BAR;
}

export const SECONDS_PER_BEAT = secondsPerBeat('calm');
export const SECONDS_PER_BAR = barSeconds('calm');
export const LOOP_SECONDS = SECONDS_PER_BAR * BAR_COUNT;

const A3 = 220;
const A4 = 440;
const B4 = 493.88;
const C5 = 523.25;
const D5 = 587.33;
const E5 = 659.25;
const F5 = 698.46;
const G5 = 783.99;

/** [bar-relative beat, hz, beats] per bar. A natural minor: A B C D E F G only. */
const MELODY_BARS: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
  [[0, A4, 1], [1, C5, 1], [2, E5, 1]],
  [[0, D5, 2], [2, C5, 1]],
  [[0, B4, 1], [1, C5, 1], [2, D5, 1]],
  [[0, A4, 2]],
  [[0, E5, 1], [1, D5, 1], [2, C5, 1]],
  [[0, F5, 2], [2, E5, 1]],
  [[0, D5, 1], [1, C5, 1], [2, B4, 1]],
  [[0, C5, 2], [2, B4, 1]],
  [[0, A4, 1], [1, C5, 1], [2, E5, 1]],
  [[0, G5, 2], [2, E5, 1]],
  [[0, F5, 1], [1, D5, 1], [2, B4, 1]],
  [[0, A4, 2], [0, A3, 2]],
];

/** The fixed 12-bar music-box melody. */
export function melodyNotes(variation: Variation = 'calm'): NoteEvent[] {
  const scale = variation === 'haunted' ? HAUNTED_OCTAVE : 1;
  const out: NoteEvent[] = [];
  MELODY_BARS.forEach((bar, barIndex) => {
    for (const [beat, hz, beats] of bar) {
      out.push({ beat: barIndex * BEATS_PER_BAR + beat, hz: hz * scale, beats, peak: NOTE_PEAK, voice: 'melody' });
    }
  });
  return out;
}

/**
 * One soft note per lit Room (at most MAX_LAYERS) for one bar. Layer i alternates bass
 * (an octave below, triangle) and bell (sine), and sits on beat i mod 3. Each lasts one beat.
 */
export function layerNotesForBar(bar: number, litValues: number[], variation: Variation = 'calm'): NoteEvent[] {
  const scale = variation === 'haunted' ? HAUNTED_OCTAVE : 1;
  const barIndex = ((Math.trunc(bar) % BAR_COUNT) + BAR_COUNT) % BAR_COUNT;
  const count = Math.min(litValues.length, MAX_LAYERS);
  const out: NoteEvent[] = [];
  for (let i = 0; i < count; i++) {
    const base = valueToFrequency(litValues[i]!);
    const isBass = i % 2 === 0;
    out.push({
      beat: barIndex * BEATS_PER_BAR + (i % BEATS_PER_BAR),
      hz: (isBass ? base / 2 : base) * scale,
      beats: 1,
      peak: NOTE_PEAK * 0.8,
      voice: isBass ? 'bass' : 'bell',
    });
  }
  return out;
}

/** Worst-case simultaneous notes: the melody cap plus the most layers sharing one beat. */
export function maxVoices(): number {
  return MAX_MELODY_VOICES + Math.ceil(MAX_LAYERS / LAYER_BEAT_SLOTS);
}

/** Length of a note in seconds. */
export function noteSeconds(note: NoteEvent, variation: Variation = 'calm'): number {
  return Math.min(note.beats * secondsPerBeat(variation), MAX_NOTE_SECONDS);
}
