import { describe, expect, it } from 'vitest';
import { createAudioEngine, SFX_NAMES, type AudioContextLike, type GainLike, type OscillatorLike, type ParamLike } from '../../../src/audio/engine';
import { valueToFrequency } from '../../../src/audio/pitch';
import type { SceneState } from '../../../src/scene/deriveSceneState';

// A fake AudioContext records nodes. Only the browser API is faked, not the engine.
function param(initial = 0): ParamLike & { sets: Array<[number, number]>; peaks: number[] } {
  const sets: Array<[number, number]> = [];
  return {
    value: initial,
    sets,
    setValueAtTime(v, t) {
      sets.push([v, t]);
      this.value = v;
    },
    peaks: [] as number[],
    linearRampToValueAtTime(v: number) {
      this.peaks.push(v);
    },
    exponentialRampToValueAtTime() {},
  };
}

function makeFake(initialState = 'suspended') {
  const oscillators: Array<OscillatorLike & { started: number; stopped: number; stopAt: number | undefined; disconnected: number }> = [];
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
        stopAt: undefined as number | undefined,
        disconnected: 0,
        onended: null as (() => void) | null,
        connect() {},
        disconnect() {
          this.disconnected += 1;
        },
        start() {
          this.started += 1;
        },
        stop(when?: number) {
          this.stopped += 1;
          this.stopAt = when ?? ctx.currentTime;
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

function scene(rooms: Array<{ roomId: string; lit: boolean; value: number; seats?: number }>): SceneState {
  return { rooms: rooms.map((r) => ({ seats: 0, ...r })), corridors: [], guests: [], levelComplete: false, easterEggFlickerTick: 0, selectedRoomId: null, selectedCell: 'B2', invalid: { tick: 0, roomId: null }, haunted: { active: false, loopRoomIds: [], startTick: 0, endTick: 0 }, finale: { kind: null, active: false } };
}

/** Advance the clock 2 s past an event and assert every oscillator has been told to stop by then. */
function expectNothingRunningAfter2s(fake: ReturnType<typeof makeFake>): void {
  (fake.ctx as { currentTime: number }).currentTime += 2;
  for (const o of fake.oscillators) {
    expect(o.stopped).toBeGreaterThan(0);
    expect(o.stopAt!).toBeLessThanOrEqual(fake.ctx.currentTime);
  }
}

function fakeTimers() {
  const cbs = new Map<number, () => void>();
  let next = 1;
  return {
    setInterval: (cb: () => void) => {
      cbs.set(next, cb);
      return next++;
    },
    clearInterval: (h: unknown) => {
      cbs.delete(h as number);
    },
    fire: () => cbs.forEach((cb) => cb()),
    active: () => cbs.size,
  };
}

const lit = (value: number) => scene([{ roomId: 'a', lit: true, value }]);
const MASTER_CAP = 0.5;

describe('audio engine', () => {
  it('creates no context, node or sound before the first gesture', async () => {
    let created = 0;
    const fake = makeFake();
    const engine = createAudioEngine(() => {
      created += 1;
      return fake.ctx;
    });
    engine.update({ scene: lit(7), evaluation: {}, muted: false });
    engine.update({ scene: lit(9), evaluation: {}, muted: false });
    for (const name of SFX_NAMES) engine.playSfx(name);
    expect(created).toBe(0);
    expect(fake.oscillators).toHaveLength(0);
    expect(fake.gains).toHaveLength(0);
    expect(fake.log.resumeCalls).toBe(0);
    await engine.start();
    expect(created).toBe(1);
    expect(fake.log.resumeCalls).toBe(1);
  });

  it('plays no continuous tone: a started engine with no events has no oscillators', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    await engine.start();
    expect(fake.oscillators).toHaveLength(0);
  });

  it('chimes once at the pitch of the value when a room lights, and again when its value changes', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    await engine.start();
    engine.update({ scene: scene([{ roomId: 'a', lit: false, value: 0 }]), evaluation: {}, muted: false });
    expect(fake.oscillators).toHaveLength(0);
    engine.update({ scene: lit(7), evaluation: {}, muted: false });
    const chimes = fake.oscillators.filter((o) => o.type === 'sine' && (o.frequency as unknown as { sets: Array<[number, number]> }).sets[0]?.[0] === valueToFrequency(7));
    expect(chimes).toHaveLength(1);
    const count = fake.oscillators.length;
    engine.update({ scene: lit(7), evaluation: {}, muted: false });
    expect(fake.oscillators.length).toBe(count); // an unchanged value does not chime again
    engine.update({ scene: lit(900), evaluation: {}, muted: false });
    expect(fake.oscillators.some((o) => (o.frequency as unknown as { sets: Array<[number, number]> }).sets[0]?.[0] === valueToFrequency(900))).toBe(true);
    expectNothingRunningAfter2s(fake);
  });

  it('leaves no oscillator running 2 seconds after any event, and disconnects when it ends', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    await engine.start();
    engine.update({ scene: lit(5), evaluation: {}, muted: false });
    engine.update({ scene: lit(6), evaluation: {}, muted: false });
    for (const name of SFX_NAMES) engine.playSfx(name);
    expectNothingRunningAfter2s(fake);
    for (const o of fake.oscillators) {
      o.onended?.();
      expect(o.disconnected).toBe(1);
    }
  });

  it('keeps chime peaks at or below 0.08 and every event peak at or below 0.12', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    await engine.start();
    engine.update({ scene: lit(5), evaluation: {}, muted: false });
    const chimeGain = fake.gains[2]!; // gains[1] is the pop
    expect(Math.max(...chimeGain.gain.peaks)).toBeLessThanOrEqual(0.08);
    engine.update({ scene: lit(6), evaluation: {}, muted: false });
    for (const name of SFX_NAMES) engine.playSfx(name);
    for (const g of fake.gains.slice(1)) {
      for (const p of g.gain.peaks) expect(p).toBeLessThanOrEqual(0.12);
    }
    const events = fake.gains.slice(1);
    expect(events.every((g) => g.gain.peaks.length > 0)).toBe(true);
  });

  it('caps the master gain at 0.5 and restores it after unmute', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    await engine.start();
    const master = fake.gains[0]!;
    expect(master.gain.value).toBeLessThanOrEqual(MASTER_CAP);
    engine.setMuted(true);
    expect(engine.isMuted()).toBe(true);
    expect(master.gain.value).toBe(0);
    engine.setMuted(false);
    expect(master.gain.value).toBeLessThanOrEqual(MASTER_CAP);
    expect(master.gain.value).toBeGreaterThan(0);
    engine.update({ scene: scene([]), evaluation: {}, muted: true });
    expect(master.gain.value).toBe(0);
  });

  it('remembers a mute chosen before the first gesture', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    engine.setMuted(true);
    expect(engine.isMuted()).toBe(true);
    await engine.start();
    expect(fake.gains[0]!.gain.value).toBe(0);
  });

  it('plays no new sound after a new evaluation (the thud is gone), only on lit changes', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    await engine.start();
    const s = scene([]);
    engine.update({ scene: s, evaluation: {}, muted: false });
    engine.update({ scene: s, evaluation: {}, muted: false });
    expect(fake.oscillators).toHaveLength(0);
  });

  it('starts no music without timers, and starts it on the first start() with timers', async () => {
    const plain = makeFake();
    await createAudioEngine(() => plain.ctx).start();
    expect(plain.oscillators).toHaveLength(0);

    const fake = makeFake();
    const timers = fakeTimers();
    const engine = createAudioEngine(() => fake.ctx, timers);
    expect(timers.active()).toBe(0);
    expect(fake.oscillators).toHaveLength(0);
    await engine.start();
    expect(timers.active()).toBe(1);
    expect(fake.oscillators.length).toBeGreaterThan(0);
    expect(engine.isMusicEnabled()).toBe(true);
    await engine.start();
    expect(timers.active()).toBe(1);
    engine.dispose();
    expect(timers.active()).toBe(0);
  });

  it('forwards lit room values to the music layers', async () => {
    const fake = makeFake();
    const timers = fakeTimers();
    const engine = createAudioEngine(() => fake.ctx, timers);
    await engine.start();
    const seen = (): number[] => fake.oscillators.map((o) => (o.frequency as unknown as { sets: Array<[number, number]> }).sets[0]![0]);
    engine.update({ scene: lit(900), evaluation: {}, muted: false });
    const before = fake.oscillators.length;
    // Run bars well past the next bar line so the layers include the lit value.
    for (let i = 0; i < 400; i += 1) {
      (fake.ctx as { currentTime: number }).currentTime += 0.05;
      timers.fire();
    }
    expect(fake.oscillators.length).toBeGreaterThan(before);
    expect(seen().some((hz) => Math.abs(hz - valueToFrequency(900) / 2) < 1e-6)).toBe(true);
    engine.setMusicEnabled(false);
    expect(engine.isMusicEnabled()).toBe(false);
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

  it('has every effect sound, each capped at 0.12 with a scheduled stop and no square or sawtooth', async () => {
    for (const name of SFX_NAMES) {
      const fake = makeFake();
      const engine = createAudioEngine(() => fake.ctx);
      await engine.start();
      const gainsBefore = fake.gains.length;
      engine.playSfx(name);
      expect(fake.oscillators.length).toBeGreaterThan(0);
      for (const g of fake.gains.slice(gainsBefore)) {
        expect(g.gain.peaks.length).toBeGreaterThan(0);
        for (const p of g.gain.peaks) expect(p).toBeLessThanOrEqual(0.12);
      }
      for (const o of fake.oscillators) {
        expect(o.type === 'square' || o.type === 'sawtooth').toBe(false);
        expect(['sine', 'triangle']).toContain(o.type);
      }
      expectNothingRunningAfter2s(fake);
    }
  });

  it('plays no effect sound before the first gesture', () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    for (const name of SFX_NAMES) engine.playSfx(name);
    expect(fake.oscillators).toHaveLength(0);
  });

  it('pops once when a room lights, not when its value changes', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    await engine.start();
    const pops = () => fake.oscillators.filter((o) => (o.frequency as unknown as { sets: Array<[number, number]> }).sets[0]?.[0] === 520).length;
    engine.update({ scene: lit(7), evaluation: {}, muted: false });
    expect(pops()).toBe(1);
    engine.update({ scene: lit(8), evaluation: {}, muted: false });
    expect(pops()).toBe(1);
  });

  it('bonks when the invalid tick rises, and only then', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    await engine.start();
    const bonks = () => fake.oscillators.filter((o) => (o.frequency as unknown as { sets: Array<[number, number]> }).sets[0]?.[0] === 330).length;
    const withTick = (tick: number): SceneState => ({ ...scene([]), invalid: { tick, roomId: null } });
    engine.update({ scene: withTick(0), evaluation: {}, muted: false });
    expect(bonks()).toBe(0);
    engine.update({ scene: withTick(1), evaluation: {}, muted: false });
    expect(bonks()).toBe(1);
    engine.update({ scene: withTick(1), evaluation: {}, muted: false });
    expect(bonks()).toBe(1);
  });

  it('sets master gain to MASTER_GAIN * volume, and zero while muted', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    expect(engine.getVolume()).toBe(0.6);
    await engine.start();
    const master = fake.gains[0]!;
    expect(master.gain.value).toBeCloseTo(0.5 * 0.6, 10);
    engine.setVolume(1);
    expect(master.gain.value).toBeCloseTo(0.5, 10);
    engine.setVolume(0.2);
    expect(master.gain.value).toBeCloseTo(0.1, 10);
    engine.setMuted(true);
    expect(master.gain.value).toBe(0);
    engine.setVolume(0.8);
    expect(master.gain.value).toBe(0);
    engine.setMuted(false);
    expect(master.gain.value).toBeCloseTo(0.4, 10);
    engine.setVolume(5);
    expect(engine.getVolume()).toBe(1);
    engine.setVolume(-1);
    expect(engine.getVolume()).toBe(0);
  });

  it('takes music and volume from update()', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx, fakeTimers());
    await engine.start();
    engine.update({ scene: scene([]), evaluation: {}, muted: false, musicOn: false, volume: 0.5 });
    expect(engine.isMusicEnabled()).toBe(false);
    expect(engine.getVolume()).toBe(0.5);
    expect(fake.gains[0]!.gain.value).toBeCloseTo(0.25, 10);
  });

  it('turning music off keeps effects playing, and turning it on again works', async () => {
    const fake = makeFake();
    const timers = fakeTimers();
    const engine = createAudioEngine(() => fake.ctx, timers);
    await engine.start();
    engine.setMusicEnabled(false);
    // Past the 0.5 s fade, every music node has been told to stop.
    (fake.ctx as { currentTime: number }).currentTime += 3;
    for (let i = 0; i < 10; i += 1) timers.fire();
    for (const o of fake.oscillators) expect(o.stopped).toBeGreaterThan(0);
    const before = fake.oscillators.length;
    engine.playSfx('pop');
    expect(fake.oscillators.length).toBe(before + 1);
    engine.setMusicEnabled(true);
    expect(engine.isMusicEnabled()).toBe(true);
  });
});
