import { describe, expect, it } from 'vitest';
import {
  BAR_COUNT,
  BEATS_PER_BAR,
  BPM,
  MAX_LAYERS,
  MAX_MELODY_VOICES,
  MAX_NOTE_SECONDS,
  MUSIC_BUS_GAIN,
  NOTE_PEAK,
  layerNotesForBar,
  maxVoices,
  melodyNotes,
  noteSeconds,
  HAUNTED_BPM,
  HAUNTED_OCTAVE,
  barSeconds,
  secondsPerBeat,
} from '../../../src/audio/score';

/** Pitch classes of A natural minor, as semitones above A. */
const A_MINOR = new Set([0, 2, 3, 5, 7, 8, 10]);

function pitchClass(hz: number): number {
  const semis = Math.round(12 * Math.log2(hz / 440));
  return ((semis % 12) + 12) % 12;
}

describe('score', () => {
  it('is 3/4 at 72 BPM over 12 bars', () => {
    expect(BPM).toBe(72);
    expect(BEATS_PER_BAR).toBe(3);
    expect(BAR_COUNT).toBe(12);
    const notes = melodyNotes();
    const bars = new Set(notes.map((n) => Math.floor(n.beat / BEATS_PER_BAR)));
    expect([...bars].sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_, i) => i));
    for (const n of notes) {
      expect(n.beat).toBeGreaterThanOrEqual(0);
      expect(n.beat + n.beats).toBeLessThanOrEqual(BAR_COUNT * BEATS_PER_BAR);
    }
  });

  it('uses only notes of A natural minor, and starts and ends on A', () => {
    const notes = melodyNotes();
    for (const n of notes) expect(A_MINOR.has(pitchClass(n.hz))).toBe(true);
    expect(pitchClass(notes[0]!.hz)).toBe(0);
    expect(pitchClass(notes[notes.length - 1]!.hz)).toBe(0);
  });

  it('has no note longer than 2 s and no peak above NOTE_PEAK', () => {
    for (const n of [...melodyNotes(), ...layerNotesForBar(0, [10, 200, 400, 600, 800, 900, 950, 999])]) {
      expect(noteSeconds(n)).toBeLessThanOrEqual(MAX_NOTE_SECONDS);
      expect(n.peak).toBeLessThanOrEqual(NOTE_PEAK);
    }
  });

  it('keeps the melody within MAX_MELODY_VOICES at once', () => {
    const notes = melodyNotes();
    for (const a of notes) {
      const overlapping = notes.filter((b) => b.beat <= a.beat && a.beat < b.beat + b.beats).length;
      expect(overlapping).toBeLessThanOrEqual(MAX_MELODY_VOICES);
    }
  });

  it('keeps the music bus under 0.1 at worst-case voices', () => {
    expect(MUSIC_BUS_GAIN * maxVoices() * NOTE_PEAK).toBeLessThanOrEqual(0.1);
  });

  it('bounds real simultaneous voices by maxVoices()', () => {
    const lit = Array.from({ length: MAX_LAYERS }, (_, i) => 100 + i * 100);
    const all = [...melodyNotes(), ...layerNotesForBar(11, lit)];
    for (const a of all) {
      const overlapping = all.filter((b) => b.beat <= a.beat && a.beat < b.beat + b.beats).length;
      expect(overlapping).toBeLessThanOrEqual(maxVoices());
    }
  });

  it('gives no layers when no room is lit', () => {
    expect(layerNotesForBar(3, [])).toEqual([]);
  });

  it('alternates bass and bell and places layers inside the bar', () => {
    const notes = layerNotesForBar(2, [10, 20, 30, 40]);
    expect(notes.map((n) => n.voice)).toEqual(['bass', 'bell', 'bass', 'bell']);
    expect(notes.map((n) => n.beat)).toEqual([6, 7, 8, 6]);
  });

  it('has a haunted variation: the same 12 bars, one octave lower, 54 BPM', () => {
    expect(HAUNTED_BPM).toBe(54);
    expect(HAUNTED_OCTAVE).toBe(0.5);
    const calm = melodyNotes();
    const haunted = melodyNotes('haunted');
    expect(haunted).toHaveLength(calm.length);
    haunted.forEach((n, i) => {
      expect(n.beat).toBe(calm[i]!.beat);
      expect(n.beats).toBe(calm[i]!.beats);
      expect(n.hz).toBeCloseTo(calm[i]!.hz / 2, 10);
      expect(n.peak).toBe(NOTE_PEAK);
    });
    expect(secondsPerBeat('haunted')).toBeCloseTo(60 / 54, 10);
    expect(barSeconds('haunted')).toBeCloseTo(3 * (60 / 54), 10);
    expect(barSeconds('haunted')).toBeGreaterThan(barSeconds('calm'));
  });

  it('defaults to the calm variation', () => {
    expect(melodyNotes()).toEqual(melodyNotes('calm'));
    expect(secondsPerBeat()).toBeCloseTo(60 / BPM, 10);
    expect(layerNotesForBar(1, [100, 200])).toEqual(layerNotesForBar(1, [100, 200], 'calm'));
  });

  it('caps haunted notes at 2 s (a two-beat note would be 2.22 s) and keeps the gain budget', () => {
    const two = melodyNotes('haunted').find((n) => n.beats === 2)!;
    expect(two.beats * secondsPerBeat('haunted')).toBeGreaterThan(MAX_NOTE_SECONDS);
    for (const n of [...melodyNotes('haunted'), ...layerNotesForBar(0, [10, 200, 400, 600, 800, 900, 950, 999], 'haunted')]) {
      expect(noteSeconds(n, 'haunted')).toBeLessThanOrEqual(MAX_NOTE_SECONDS);
      expect(n.peak).toBeLessThanOrEqual(NOTE_PEAK);
    }
    expect(MUSIC_BUS_GAIN * maxVoices() * NOTE_PEAK).toBeLessThanOrEqual(0.1);
  });

  it('puts haunted layers an octave below the calm ones', () => {
    const calm = layerNotesForBar(0, [100, 200, 300]);
    const haunted = layerNotesForBar(0, [100, 200, 300], 'haunted');
    haunted.forEach((n, i) => expect(n.hz).toBeCloseTo(calm[i]!.hz / 2, 10));
  });
});
