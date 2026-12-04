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
export type AudioBufferLike = { getChannelData(channel: number): Float32Array };
export type BufferSourceLike = NodeLike & {
  buffer: AudioBufferLike | null;
  start(when?: number): void;
  stop(when?: number): void;
  onended?: (() => void) | null;
};
export type BiquadFilterLike = NodeLike & { type: string; frequency: ParamLike };
export type AudioContextLike = {
  readonly state: string;
  readonly currentTime: number;
  readonly destination: unknown;
  resume(): Promise<void>;
  createOscillator(): OscillatorLike;
  createGain(): GainLike;
  /** Optional so a browser or fake without them still plays everything except Thunder. */
  createBuffer?(channels: number, length: number, sampleRate: number): AudioBufferLike;
  createBufferSource?(): BufferSourceLike;
  createBiquadFilter?(): BiquadFilterLike;
  /** Optional so a fake without it still works. Used to release a context whose setup failed. */
  close?(): Promise<void>;
};

export type EngineInput = {
  scene: SceneState;
  evaluation: unknown;
  muted: boolean;
  /** Music on or off. Left alone when omitted. */
  musicOn?: boolean;
  /** Volume from 0 to 1. Left alone when omitted. */
  volume?: number;
};

export type SfxName = 'pop' | 'whoosh' | 'sparkle' | 'bonk' | 'fanfare' | 'nudge' | 'thunder' | 'uhoh';
export const SFX_NAMES: readonly SfxName[] = ['pop', 'whoosh', 'sparkle', 'bonk', 'fanfare', 'nudge', 'thunder', 'uhoh'];

export type AudioEngine = {
  /**
   * Create (first call) and resume the context. Call only from a real user gesture. Resolves true once the
   * context is running; false means retry on the next gesture. Before the first call no sound is made.
   */
  start(): Promise<boolean>;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  /** Set the volume from 0 to 1 (clamped). Master gain is `muted ? 0 : MASTER_GAIN * volume`. */
  setVolume(volume: number): void;
  getVolume(): number;
  setMusicEnabled(on: boolean): void;
  isMusicEnabled(): boolean;
  /** React to a new snapshot: lit values go to the music layers, a chime plays when a room lights or its value changes. */
  update(input: EngineInput): void;
  /** Play one short effect sound. Does nothing before the first gesture. */
  playSfx(name: SfxName): void;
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
/** Thunder: a short low rumble of noise, never sustained. */
export const THUNDER_SECONDS = 1.4;
export const THUNDER_PEAK = 0.1;
export const THUNDER_LOWPASS_HZ = 320;
const THUNDER_SAMPLE_RATE = 22050;
const THUNDER_ATTACK_S = 0.08;
const THUNDER_DECAY_END_S = 1.3;
/** The Uh_Oh_Motif: E5 then C5, two soft triangle bells. */
export const UHOH_PEAK = 0.08;
export const UHOH_NOTE_SECONDS = 0.45;
export const UHOH_HZ: readonly [number, number] = [659.25, 523.25];
export const UHOH_STEP_S = 0.18;
/** Seconds between Thunder and the motif. */
export const UHOH_DELAY_S = 0.3;

/** Fill a mono buffer with noise from a fixed linear congruential generator: the same rumble every time. */
export function fillThunderNoise(data: Float32Array): void {
  let seed = 13;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = (seed / 0x80000000) - 1;
  }
}

export const CHORD_HZ: readonly number[] = [220, 261.63, 329.63, 440];
/** Rising A minor pentatonic arpeggio for the sparkle (A5 to A6). */
export const SPARKLE_HZ: readonly number[] = [880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];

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
  let volume = 0.6;
  const chimed = new Map<string, number>();
  let lastInvalidTick = 0;
  let lastStartTick = 0;
  let lastEndTick = 0;
  let hauntedMusic = false;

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

  /** One burst of low-passed noise with a fast swell and a long decay, stopped on a schedule. */
  function thunder(c: AudioContextLike, out: GainLike, at: number): void {
    if (!c.createBuffer || !c.createBufferSource || !c.createBiquadFilter) return;
    const buffer = c.createBuffer(1, Math.round(THUNDER_SAMPLE_RATE * THUNDER_SECONDS), THUNDER_SAMPLE_RATE);
    fillThunderNoise(buffer.getChannelData(0));
    const source = c.createBufferSource();
    const filter = c.createBiquadFilter();
    const gain = c.createGain();
    source.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(THUNDER_LOWPASS_HZ, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(Math.min(THUNDER_PEAK, EVENT_PEAK_CAP), at + THUNDER_ATTACK_S);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + THUNDER_DECAY_END_S);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    source.start(at);
    source.stop(at + THUNDER_SECONDS);
  }

  function uhoh(c: AudioContextLike, out: GainLike, at: number): void {
    UHOH_HZ.forEach((hz, i) => blip(c, out, 'triangle', hz, hz, at + i * UHOH_STEP_S, UHOH_NOTE_SECONDS, UHOH_PEAK));
  }

  function playSfx(name: SfxName): void {
    if (!ctx || !master) return;
    const c = ctx;
    const out = master;
    const now = c.currentTime;
    switch (name) {
      case 'pop':
        blip(c, out, 'sine', 520, 880, now, 0.09, 0.1);
        break;
      case 'whoosh':
        blip(c, out, 'triangle', 300, 900, now, 0.35, 0.05);
        break;
      case 'sparkle':
        SPARKLE_HZ.forEach((hz, i) => blip(c, out, 'sine', hz, hz, now + i * 0.06, 0.25, 0.05));
        break;
      case 'bonk':
        blip(c, out, 'sine', 330, 180, now, 0.18, 0.08);
        break;
      case 'fanfare':
        CHORD_HZ.forEach((hz, i) => blip(c, out, 'sine', hz, hz, now + i * 0.12, 1.2, 0.05));
        break;
      case 'thunder':
        thunder(c, out, now);
        break;
      case 'uhoh':
        uhoh(c, out, now);
        break;
      case 'nudge':
        blip(c, out, 'sine', 660, 660, now, 0.5, 0.05);
        blip(c, out, 'sine', 880, 880, now + 0.3, 0.5, 0.05);
        break;
    }
  }

  /** Close a context that will not be used, ignoring any error or rejection. */
  function closeQuietly(c: AudioContextLike): void {
    try {
      c.close?.().catch(() => {});
    } catch {
      // Nothing to do: the context is dropped either way.
    }
  }

  function applyMute(): void {
    if (ctx && master) master.gain.setValueAtTime(masterTarget(), ctx.currentTime);
  }

  function masterTarget(): number {
    return muted ? 0 : MASTER_GAIN * volume;
  }

  function setVolume(next: number): void {
    const clamped = Number.isFinite(next) ? Math.min(1, Math.max(0, next)) : volume;
    if (clamped === volume) return;
    volume = clamped;
    applyMute();
  }

  function setMuted(next: boolean): void {
    if (next === muted) return;
    muted = next;
    applyMute();
  }

  return {
    async start() {
      // Everything that can throw sits inside the try: a failing AudioContext constructor or node setup
      // gives false (no sound) instead of an unhandled rejection. The context is kept only once it is
      // fully set up, so a later gesture can try again. A context whose setup failed is closed, so
      // repeated gestures do not pile up open contexts.
      let pending: AudioContextLike | null = null;
      try {
        if (!ctx) {
          const c = createContext();
          pending = c;
          const out = c.createGain();
          out.gain.value = masterTarget();
          out.connect(c.destination);
          let scheduler: MusicScheduler | null = null;
          if (timers) {
            const bus = c.createGain();
            bus.gain.value = MUSIC_BUS_GAIN;
            bus.connect(out);
            scheduler = createMusicScheduler({
              ctx: c,
              out: bus,
              now: () => c.currentTime,
              setTimer: timers.setInterval,
              clearTimer: timers.clearInterval,
            });
            scheduler.setLitValues(litValues);
            scheduler.setHaunted(hauntedMusic);
            scheduler.setEnabled(musicEnabled);
          }
          ctx = c;
          master = out;
          music = scheduler;
          pending = null;
          music?.start();
        }
        if (ctx.state === 'running') return true;
        await ctx.resume();
        return ctx.state === 'running';
      } catch {
        if (pending) closeQuietly(pending);
        return false;
      }
    },
    setMuted,
    isMuted: () => muted,
    setVolume,
    getVolume: () => volume,
    setMusicEnabled(on) {
      if (on === musicEnabled) return;
      musicEnabled = on;
      music?.setEnabled(on);
    },
    isMusicEnabled: () => musicEnabled,
    update({ scene, muted: wantMuted, musicOn, volume: wantVolume }) {
      setMuted(wantMuted);
      if (wantVolume !== undefined) setVolume(wantVolume);
      if (musicOn !== undefined && musicOn !== musicEnabled) {
        musicEnabled = musicOn;
        music?.setEnabled(musicOn);
      }
      const c = ctx;
      const out = master;
      // While haunted the layers go quiet, so the music thins with the lamps.
      litValues = scene.haunted.active ? [] : scene.rooms.filter((r) => r.lit).map((r) => r.value);
      music?.setLitValues(litValues);
      if (scene.haunted.startTick > lastStartTick) {
        hauntedMusic = true;
        music?.setHaunted(true);
        if (c && out) {
          thunder(c, out, c.currentTime);
          uhoh(c, out, c.currentTime + UHOH_DELAY_S);
        }
      }
      if (scene.haunted.endTick > lastEndTick) {
        hauntedMusic = false;
        music?.setHaunted(false);
      }
      // A reset (Restart, Start over, Free play, a new level) clears the haunting without raising endTick,
      // so the calm Waltz also returns whenever the scene is no longer haunted.
      if (!scene.haunted.active && hauntedMusic) {
        hauntedMusic = false;
        music?.setHaunted(false);
      }
      lastStartTick = scene.haunted.startTick;
      lastEndTick = scene.haunted.endTick;
      if (scene.invalid.tick > lastInvalidTick) playSfx('bonk');
      lastInvalidTick = scene.invalid.tick;
      for (const room of scene.rooms) {
        if (!room.lit) {
          chimed.delete(room.roomId);
          continue;
        }
        if (chimed.get(room.roomId) === room.value) continue;
        // Before the first gesture nothing sounds and nothing is remembered, so the room chimes once audio starts.
        if (!c || !out) continue;
        if (!chimed.has(room.roomId)) playSfx('pop');
        chimed.set(room.roomId, room.value);
        const f = valueToFrequency(room.value);
        blip(c, out, 'sine', f, f, c.currentTime, CHIME_LENGTH_S, CHIME_PEAK, 'exponential');
      }
    },
    playSfx,
    dispose() {
      chimed.clear();
      music?.stop();
      master?.disconnect();
    },
  };
}
