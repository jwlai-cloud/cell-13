import { describe, expect, it } from 'vitest';
import { createAudioEngine, type AudioContextLike, type GainLike, type OscillatorLike, type ParamLike } from '../../../src/audio/engine';
import { valueToFrequency } from '../../../src/audio/pitch';
import type { SceneState } from '../../../src/scene/deriveSceneState';

// A fake AudioContext records nodes. Only the browser API is faked, not the engine.
function param(initial = 0): ParamLike & { sets: Array<[number, number]> } {
  const sets: Array<[number, number]> = [];
  return {
    value: initial,
    sets,
    setValueAtTime(v, t) {
      sets.push([v, t]);
      this.value = v;
    },
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  };
}

function makeFake(initialState = 'suspended') {
  const oscillators: Array<OscillatorLike & { started: number; stopped: number }> = [];
  const gains: Array<GainLike & { gain: ReturnType<typeof param> }> = [];
  const log = { resumeCalls: 0 };
  let blockResume = false;
  const ctx = {
    state: initialState,
    currentTime: 0,
    destination: { name: 'destination' },
    async resume() {
      log.resumeCalls += 1;
      if (blockResume) throw new Error('blocked');
      this.state = 'running';
    },
    createOscillator() {
      const osc = {
        type: 'sine',
        frequency: param(),
        started: 0,
        stopped: 0,
        connect() {},
        disconnect() {},
        start() {
          this.started += 1;
        },
        stop() {
          this.stopped += 1;
        },
      };
      oscillators.push(osc);
      return osc;
    },
    createGain() {
      const g = { gain: param(1), connect() {}, disconnect() {} };
      gains.push(g);
      return g;
    },
  };
  return {
    ctx: ctx as unknown as AudioContextLike & { state: string },
    oscillators,
    gains,
    log,
    block: (on: boolean) => {
      blockResume = on;
    },
  };
}

function scene(rooms: Array<{ roomId: string; lit: boolean; value: number }>): SceneState {
  return { rooms, corridors: [], guests: [], levelComplete: false, easterEggFlickerTick: 0 };
}

const live = (hz: number) => (o: { frequency: { value: number }; started: number; stopped: number }) =>
  o.started > 0 && o.stopped === 0 && Math.abs(o.frequency.value - hz) < 1e-9;

describe('audio engine', () => {
  it('plays a drone from the start and loads no audio file', () => {
    const fake = makeFake();
    createAudioEngine(() => fake.ctx);
    expect(fake.oscillators).toHaveLength(1);
    expect(fake.oscillators[0]!.started).toBe(1);
  });

  it('starts a hum at the pitch of the value while a room is lit and stops it when unlit', () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    const e1 = {};
    engine.update({ scene: scene([{ roomId: 'a', lit: false, value: 0 }]), evaluation: e1, muted: false });
    expect(fake.oscillators).toHaveLength(1);

    const e2 = {};
    engine.update({ scene: scene([{ roomId: 'a', lit: true, value: 7 }]), evaluation: e2, muted: false });
    const hum = fake.oscillators.find(live(valueToFrequency(7)));
    expect(hum).toBeDefined();

    const e3 = {};
    engine.update({ scene: scene([{ roomId: 'a', lit: false, value: 0 }]), evaluation: e3, muted: false });
    expect(hum!.stopped).toBe(1);
  });

  it('does not start a second hum when the lit room is unchanged, and retunes on a new value', () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    engine.update({ scene: scene([{ roomId: 'a', lit: true, value: 5 }]), evaluation: {}, muted: false });
    const count = fake.oscillators.length;
    engine.update({ scene: scene([{ roomId: 'a', lit: true, value: 5 }]), evaluation: {}, muted: false });
    expect(fake.oscillators.length).toBe(count + 1); // only the thud for the new evaluation
    engine.update({ scene: scene([{ roomId: 'a', lit: true, value: 900 }]), evaluation: {}, muted: false });
    const hum = fake.oscillators[1]!;
    expect(hum.frequency.value).toBeCloseTo(valueToFrequency(900), 9);
  });

  it('plays a thud after each new evaluation, not on notes or selection changes', () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    const e = {};
    const s = scene([]);
    engine.update({ scene: s, evaluation: e, muted: false });
    const base = fake.oscillators.length;
    engine.update({ scene: s, evaluation: e, muted: false });
    expect(fake.oscillators.length).toBe(base);
    engine.update({ scene: s, evaluation: {}, muted: false });
    expect(fake.oscillators.length).toBe(base + 1);
  });

  it('silences everything while muted and restores sound when unmuted', () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    const master = fake.gains[0]!;
    expect(master.gain.value).toBe(1);
    engine.setMuted(true);
    expect(engine.isMuted()).toBe(true);
    expect(master.gain.value).toBe(0);
    engine.setMuted(false);
    expect(master.gain.value).toBe(1);
    engine.update({ scene: scene([]), evaluation: {}, muted: true });
    expect(master.gain.value).toBe(0);
  });

  it('resumes on the first gesture and retries when the browser blocks it', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    fake.block(true);
    expect(await engine.start()).toBe(false);
    expect(fake.ctx.state).toBe('suspended');
    fake.block(false);
    expect(await engine.start()).toBe(true);
    expect(fake.ctx.state).toBe('running');
    const calls = fake.log.resumeCalls;
    expect(await engine.start()).toBe(true);
    expect(fake.log.resumeCalls).toBe(calls);
  });

  it('plays the chord and three knocks plus a creak', () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    const before = fake.oscillators.length;
    engine.playChord();
    expect(fake.oscillators.length).toBe(before + 4);
    const mid = fake.oscillators.length;
    engine.playKnocksAndCreak();
    expect(fake.oscillators.length).toBe(mid + 4);
    expect(fake.oscillators.slice(mid, mid + 3).every((o) => o.type === 'square')).toBe(true);
    expect(fake.oscillators[mid + 3]!.type).toBe('sawtooth');
  });
});
