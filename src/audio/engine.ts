// Audio engine (design Component 10). The only module that touches WebAudio. All sound is
// synthesised from oscillators and gains; no audio file is loaded. It reads only SceneState
// (and a result identity to detect a new evaluation), never raw cell text.
import type { SceneState } from '../scene/deriveSceneState';
import { valueToFrequency } from './pitch';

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
  /** Resume the context after a user gesture. Resolves true once the context is running; false means retry on the next gesture. */
  start(): Promise<boolean>;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  /** React to a new snapshot: thud on each new evaluation, hums follow the lit rooms. */
  update(input: EngineInput): void;
  playChord(): void;
  playKnocksAndCreak(): void;
  dispose(): void;
};

export const DRONE_HZ = 55;
export const HUM_GAIN = 0.04;
export const CHORD_HZ: readonly number[] = [220, 261.63, 329.63, 440];
/** Seconds between the three knocks, and the creak that follows them. */
export const KNOCK_GAP_S = 0.35;

export function createAudioEngine(createContext: () => AudioContextLike): AudioEngine {
  const ctx = createContext();
  const master = ctx.createGain();
  master.gain.value = 1;
  master.connect(ctx.destination);

  let muted = false;
  let lastEvaluation: unknown = undefined;
  const hums = new Map<string, { osc: OscillatorLike; gain: GainLike; value: number }>();

  // Low drone: always on, very quiet.
  const droneOsc = ctx.createOscillator();
  const droneGain = ctx.createGain();
  droneOsc.type = 'sine';
  droneOsc.frequency.value = DRONE_HZ;
  droneGain.gain.value = 0.06;
  droneOsc.connect(droneGain);
  droneGain.connect(master);
  droneOsc.start();

  /** A short enveloped tone: ramps up quickly and decays to silence. */
  function blip(
    type: string,
    from: number,
    to: number,
    at: number,
    length: number,
    peak: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(peak, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain);
    gain.connect(master);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }

  function setMuted(next: boolean): void {
    if (next === muted) return;
    muted = next;
    master.gain.setValueAtTime(muted ? 0 : 1, ctx.currentTime);
  }

  function stopHum(roomId: string): void {
    const hum = hums.get(roomId);
    if (!hum) return;
    hum.osc.stop();
    hum.osc.disconnect();
    hum.gain.disconnect();
    hums.delete(roomId);
  }

  return {
    async start() {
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
    update({ scene, evaluation, muted: wantMuted }) {
      setMuted(wantMuted);
      if (lastEvaluation !== undefined && evaluation !== lastEvaluation) {
        blip('sine', 120, 40, ctx.currentTime, 0.18, 0.25);
      }
      lastEvaluation = evaluation;
      const litNow = new Set<string>();
      for (const room of scene.rooms) {
        if (!room.lit) continue;
        litNow.add(room.roomId);
        const frequency = valueToFrequency(room.value);
        const hum = hums.get(room.roomId);
        if (hum) {
          if (hum.value !== room.value) {
            hum.osc.frequency.setValueAtTime(frequency, ctx.currentTime);
            hum.value = room.value;
          }
          continue;
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = frequency;
        gain.gain.value = HUM_GAIN;
        osc.connect(gain);
        gain.connect(master);
        osc.start();
        hums.set(room.roomId, { osc, gain, value: room.value });
      }
      for (const roomId of [...hums.keys()]) if (!litNow.has(roomId)) stopHum(roomId);
    },
    playChord() {
      const now = ctx.currentTime;
      for (const hz of CHORD_HZ) blip('sine', hz, hz, now, 2.2, 0.12);
    },
    playKnocksAndCreak() {
      const now = ctx.currentTime;
      for (let i = 0; i < 3; i += 1) blip('square', 90, 45, now + i * KNOCK_GAP_S, 0.12, 0.3);
      // Door creak: a slow sawtooth glide that wobbles upward.
      blip('sawtooth', 150, 320, now + 3 * KNOCK_GAP_S + 0.1, 0.9, 0.08);
    },
    dispose() {
      for (const roomId of [...hums.keys()]) stopHum(roomId);
      droneOsc.stop();
      droneOsc.disconnect();
      droneGain.disconnect();
      master.disconnect();
    },
  };
}
