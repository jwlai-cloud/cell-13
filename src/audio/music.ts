// Music_Scheduler (design: Music_Scheduler). Schedules the Waltz score on the audio clock with a short
// look-ahead timer. It receives the context, clock and timer as arguments and never names the global
// AudioContext, so only engine.ts creates one.
import type { AudioContextLike, GainLike, OscillatorLike } from './engine';
import {
  BAR_COUNT,
  BEATS_PER_BAR,
  MAX_NOTE_SECONDS,
  MUSIC_BUS_GAIN,
  barSeconds,
  layerNotesForBar,
  melodyNotes,
  noteSeconds,
  secondsPerBeat,
  type NoteEvent,
  type Variation,
} from './score';

export type MusicDeps = {
  ctx: AudioContextLike;
  /** The music bus. The scheduler sets its gain to MUSIC_BUS_GAIN and fades it when disabled. */
  out: GainLike;
  now: () => number;
  setTimer: (cb: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
};

export type MusicScheduler = {
  start(): void;
  /** Layers follow these lit values from the next bar line. */
  setLitValues(values: number[]): void;
  /** false: fade over 0.5 s, then stop. true: start again if stopped. */
  setEnabled(on: boolean): void;
  /** Switch to the haunted (true) or calm (false) Waltz. Takes effect at the next bar line. */
  setHaunted(on: boolean): void;
  /** Stop and disconnect every live node. Idempotent. */
  stop(): void;
  liveNodeCount(): number;
};

export const TIMER_MS = 50;
export const LOOKAHEAD_S = 0.2;
export const ATTACK_S = 0.03;
export const FADE_S = 0.5;
/** Seconds between start() and the first beat. */
export const START_DELAY_S = 0.1;
const FLOOR_GAIN = 0.0001;
const STOP_PAD_S = 0.05;

type Live = { osc: OscillatorLike; gain: GainLike };
type Pending = { time: number; note: NoteEvent; variation: Variation };

export function createMusicScheduler(deps: MusicDeps): MusicScheduler {
  const { ctx, out, now, setTimer, clearTimer } = deps;
  const melodies: Record<Variation, NoteEvent[]> = { calm: melodyNotes('calm'), haunted: melodyNotes('haunted') };
  const live = new Set<Live>();
  let timer: unknown = null;
  let running = false;
  let started = false;
  let enabled = true;
  let t0 = 0;
  let nextBar = 0; // absolute bar counter, wraps modulo BAR_COUNT for content
  let nextBarTime = 0; // start time of bar `nextBar`; each bar adds its own length, so no gap or overlap
  let variation: Variation = 'calm';
  let wantHaunted = false; // read only when a new bar is prepared
  let pending: Pending[] = [];
  let litValues: number[] = [];
  let fadeEnd: number | null = null;

  function scheduleNote(p: Pending): void {
    const length = Math.min(noteSeconds(p.note, p.variation), MAX_NOTE_SECONDS);
    const end = p.time + length;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = p.note.voice === 'bass' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(p.note.hz, p.time);
    gain.gain.setValueAtTime(FLOOR_GAIN, p.time);
    gain.gain.linearRampToValueAtTime(p.note.peak, p.time + ATTACK_S);
    gain.gain.exponentialRampToValueAtTime(FLOOR_GAIN, end);
    osc.connect(gain);
    gain.connect(out);
    const entry: Live = { osc, gain };
    live.add(entry);
    osc.onended = () => {
      if (!live.delete(entry)) return;
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(p.time);
    osc.stop(end + STOP_PAD_S);
  }

  /** Queue one bar. The layer list is taken now, so lit changes land on a bar line. */
  function prepareBar(counter: number): void {
    const barInLoop = counter % BAR_COUNT;
    const barStart = nextBarTime;
    variation = wantHaunted ? 'haunted' : 'calm';
    const events: NoteEvent[] = [
      ...melodies[variation].filter((n) => Math.floor(n.beat / BEATS_PER_BAR) === barInLoop),
      ...layerNotesForBar(barInLoop, litValues, variation),
    ];
    for (const note of events) {
      const beatInBar = note.beat - barInLoop * BEATS_PER_BAR;
      pending.push({ time: barStart + beatInBar * secondsPerBeat(variation), note, variation });
    }
    nextBarTime = barStart + barSeconds(variation);
  }

  function tick(): void {
    const t = now();
    if (fadeEnd !== null) {
      if (t >= fadeEnd) stop();
      return;
    }
    const horizon = t + LOOKAHEAD_S;
    while (nextBarTime <= horizon) {
      prepareBar(nextBar);
      nextBar += 1;
    }
    const due: Pending[] = [];
    const later: Pending[] = [];
    for (const p of pending) (p.time <= horizon ? due : later).push(p);
    pending = later;
    for (const p of due) scheduleNote(p);
  }

  function begin(): void {
    if (running) return;
    running = true;
    fadeEnd = null;
    t0 = now() + START_DELAY_S;
    nextBar = 0;
    nextBarTime = t0;
    pending = [];
    out.gain.setValueAtTime(MUSIC_BUS_GAIN, now());
    timer = setTimer(tick, TIMER_MS);
    tick();
  }

  function stop(): void {
    if (timer !== null) clearTimer(timer);
    timer = null;
    running = false;
    fadeEnd = null;
    pending = [];
    for (const { osc, gain } of live) {
      osc.onended = null;
      try {
        osc.stop();
      } catch {
        // Already stopped or never started: the node is disconnected below either way.
      }
      osc.disconnect();
      gain.disconnect();
    }
    live.clear();
  }

  return {
    start() {
      started = true;
      if (enabled) begin();
    },
    setLitValues(values) {
      litValues = values.slice();
    },
    setHaunted(on) {
      wantHaunted = on;
    },
    setEnabled(on) {
      if (on === enabled) return;
      enabled = on;
      if (on) {
        // A fade in progress is cancelled by restarting cleanly.
        if (running) stop();
        if (started) begin();
        return;
      }
      if (!running) return;
      const t = now();
      out.gain.setValueAtTime(MUSIC_BUS_GAIN, t);
      out.gain.linearRampToValueAtTime(0, t + FADE_S);
      fadeEnd = t + FADE_S;
    },
    stop,
    liveNodeCount: () => live.size * 2,
  };
}
