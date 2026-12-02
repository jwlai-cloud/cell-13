// Audio engine (design Component 10). The only module that touches WebAudio. All sound is
// synthesised from oscillators and gains; no audio file is loaded. It reads only SceneState
// (and a result identity to detect a new evaluation), never raw cell text.
import type { SceneState } from '../scene/deriveSceneState';
import { valueToFrequency } from './pitch';
import { createMusicScheduler, type MusicScheduler } from './music';
import { MUSIC_BUS_GAIN } from './score';

/** The slice of WebAudio the engine uses. The browser's AudioContext satisfies it; tests pass a fake. */
export type ParamLike = {
  value: number;
  setValueAtTime(value: number, time: number): unknown;
  linearRampToValueAtTime(value: number, time: number): unknown;
  exponentialRampToValueAtTime(value: number, time: number): unknown;
};
export type NodeLike = { connect(destination: unknown): unknown; disconnect(): unknown };
export type OscillatorLike = NodeLike & {
  type: string;
  frequency: ParamLike;
  start(when?: number): void;
  stop(when?: number): void;
  onended?: (() => void) | null;
};
export type GainLike = NodeLike & { gain: ParamLike };
export type AudioContextLike = {
  readonly state: string;
  readonly currentTime: number;
  readonly destination: unknown;
  resume(): Promise<void>;
  createOscillator(): OscillatorLike;
  createGain(): GainLike;
};

export type EngineInput = { scene: SceneState; evaluation: unknown; muted: boolean };

export type AudioEngine = {
  /**
   * Create (first call) and resume the context. Call only from a real user gesture. Resolves true once the
   * context is running; false means retry on the next gesture. Before the first call no sound is made.
   */
  start(): Promise<boolean>;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  setMusicEnabled(on: boolean): void;
  isMusicEnabled(): boolean;
  /** React to a new snapshot: lit values go to the music layers, a chime plays when a room lights or its value changes. */
  update(input: EngineInput): void;
  playChord(): void;
  playKnocksAndCreak(): void;
  dispose(): void;
};

/** Master gain when unmuted. */
export const MASTER_GAIN = 0.5;
/** Peak gain of a room chime. */
export const CHIME_PEAK = 0.08;
/** Seconds a chime takes to decay to silence. */
export const CHIME_LENGTH_S = 1.15;
/** No event sound may peak above this gain. */
export const EVENT_PEAK_CAP = 0.12;
export const CHORD_HZ: readonly number[] = [220, 261.63, 329.63, 440];
/** Seconds between the three knocks, and the creak that follows them. */
export const KNOCK_GAP_S = 0.35;

/** Timer functions for the music look-ahead. Without them the engine plays no music. */
export type EngineTimers = {
  setInterval: (cb: () => void, ms: number) => unknown;
  clearInterval: (handle: unknown) => void;
};

export function createAudioEngine(createContext: () => AudioContextLike, timers?: EngineTimers): AudioEngine {
  // The context is created lazily on the first gesture, so nothing exists or sounds before then.
  let ctx: AudioContextLike | null = null;
  let master: GainLike | null = null;
  let music: MusicScheduler | null = null;
  let musicEnabled = true;
  let litValues: number[] = [];
  let muted = false;
  const chimed = new Map<string, number>();

  /** A short enveloped tone: ramps up quickly, decays to silence, then stops and disconnects. */
  function blip(
    c: AudioContextLike,
    out: GainLike,
    type: string,
    from: number,
    to: number,
    at: number,
    length: number,
    peak: number,
    ramp: 'linear' | 'exponential' = 'linear',
  ): void {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(Math.min(peak, EVENT_PEAK_CAP), at + (ramp === 'linear' ? 0.01 : 0.02));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain);
    gain.connect(out);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(at);
    osc.stop(at + length + 0.05);
  }

  function applyMute(): void {
    if (ctx && master) master.gain.setValueAtTime(muted ? 0 : MASTER_GAIN, ctx.currentTime);
  }

  function setMuted(next: boolean): void {
    if (next === muted) return;
    muted = next;
    applyMute();
  }

  return {
    async start() {
      if (!ctx) {
        ctx = createContext();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : MASTER_GAIN;
        master.connect(ctx.destination);
        if (timers) {
          const c = ctx;
          const bus = c.createGain();
          bus.gain.value = MUSIC_BUS_GAIN;
          bus.connect(master);
          music = createMusicScheduler({
            ctx: c,
            out: bus,
            now: () => c.currentTime,
            setTimer: timers.setInterval,
            clearTimer: timers.clearInterval,
          });
          music.setLitValues(litValues);
          music.setEnabled(musicEnabled);
          music.start();
        }
      }
      if (ctx.state === 'running') return true;
      try {
        await ctx.resume();
      } catch {
        return false;
      }
      return ctx.state === 'running';
    },
    setMuted,
    isMuted: () => muted,
    setMusicEnabled(on) {
      musicEnabled = on;
      music?.setEnabled(on);
    },
    isMusicEnabled: () => musicEnabled,
    update({ scene, muted: wantMuted }) {
      setMuted(wantMuted);
      const c = ctx;
      const out = master;
      litValues = scene.rooms.filter((r) => r.lit).map((r) => r.value);
      music?.setLitValues(litValues);
      for (const room of scene.rooms) {
        if (!room.lit) {
          chimed.delete(room.roomId);
          continue;
        }
        if (chimed.get(room.roomId) === room.value) continue;
        // Before the first gesture nothing sounds and nothing is remembered, so the room chimes once audio starts.
        if (!c || !out) continue;
        chimed.set(room.roomId, room.value);
        const f = valueToFrequency(room.value);
        blip(c, out, 'sine', f, f, c.currentTime, CHIME_LENGTH_S, CHIME_PEAK, 'exponential');
      }
    },
    playChord() {
      if (!ctx || !master) return;
      const now = ctx.currentTime;
      for (const hz of CHORD_HZ) blip(ctx, master, 'sine', hz, hz, now, 1.8, 0.03);
    },
    playKnocksAndCreak() {
      if (!ctx || !master) return;
      const now = ctx.currentTime;
      for (let i = 0; i < 3; i += 1) blip(ctx, master, 'square', 90, 45, now + i * KNOCK_GAP_S, 0.12, 0.1);
      // Door creak: a short sawtooth glide upward.
      blip(ctx, master, 'sawtooth', 150, 320, now + 3 * KNOCK_GAP_S + 0.1, 0.7, 0.06);
    },
    dispose() {
      chimed.clear();
      music?.stop();
      master?.disconnect();
    },
  };
}
