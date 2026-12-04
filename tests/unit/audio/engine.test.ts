import { describe, expect, it } from 'vitest';
import { THUNDER_PEAK, THUNDER_SECONDS, UHOH_PEAK, UHOH_HZ } from '../../../src/audio/engine';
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
  const sources: Array<{ buffer: { length: number; data: Float32Array } | null; started: number[]; stopAt: number | undefined; disconnected: number; onended: (() => void) | null }> = [];
  const filters: Array<{ type: string; frequency: ReturnType<typeof param> }> = [];
  const buffers: Array<{ length: number; data: Float32Array; getChannelData(c: number): Float32Array }> = [];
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
    createBuffer(_channels: number, length: number) {
      const b = { length, data: new Float32Array(length), getChannelData() { return this.data; } };
      buffers.push(b);
      return b;
    },
    createBufferSource() {
      const src = {
        buffer: null as { length: number; data: Float32Array } | null,
        started: [] as number[],
        stopAt: undefined as number | undefined,
        disconnected: 0,
        onended: null as (() => void) | null,
        connect() {},
        disconnect() { this.disconnected += 1; },
        start(when?: number) { this.started.push(when ?? 0); },
        stop(when?: number) { this.stopAt = when; },
      };
      sources.push(src);
      return src;
    },
    createBiquadFilter() {
      const f = { type: 'lowpass', frequency: param(), connect() {}, disconnect() {} };
      filters.push(f);
      return f;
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
    sources,
    filters,
    buffers,
    log,
    block: (on: boolean) => {
      blockResume = on;
    },
  };
}

function scene(rooms: Array<{ roomId: string; lit: boolean; value: number; seats?: number }>): SceneState {
  return { rooms: rooms.map((r) => ({ seats: 0, ...r })), corridors: [], guests: [], levelComplete: false, easterEggFlickerTick: 0, selectedRoomId: null, selectedCell: 'B2', invalid: { tick: 0, roomId: null }, haunted: { active: false, loopRoomIds: [], startTick: 0, endTick: 0 }, finale: { kind: null, active: false }, guide: { say: null, coachCell: null, preview: null } };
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
      expect(fake.oscillators.length + fake.sources.length).toBeGreaterThan(0);
      for (const g of fake.gains.slice(gainsBefore)) {
        expect(g.gain.peaks.length).toBeGreaterThan(0);
        for (const p of g.gain.peaks) expect(p).toBeLessThanOrEqual(0.12);
      }
      for (const o of fake.oscillators) {
        expect(o.type === 'square' || o.type === 'sawtooth').toBe(false);
        expect(['sine', 'triangle']).toContain(o.type);
      }
      expectNothingRunningAfter2s(fake);
      for (const src of fake.sources) expect(src.stopAt!).toBeLessThanOrEqual(fake.ctx.currentTime);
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

  const hauntedScene = (active: boolean, startTick: number, endTick: number): SceneState => ({
    ...scene([]),
    haunted: { active, loopRoomIds: [], startTick, endTick },
  });

  it('thunder is 1.4 s of low-passed fixed noise with peak 0.1 and a scheduled stop', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    await engine.start();
    const before = fake.gains.length;
    engine.playSfx('thunder');
    expect(fake.sources).toHaveLength(1);
    expect(fake.filters[0]!.type).toBe('lowpass');
    expect(fake.filters[0]!.frequency.sets[0]![0]).toBe(320);
    expect(fake.buffers[0]!.data.some((v) => v !== 0)).toBe(true);
    expect(Math.max(...fake.buffers[0]!.data.map(Math.abs))).toBeLessThanOrEqual(1);
    expect(fake.sources[0]!.stopAt).toBeCloseTo(THUNDER_SECONDS, 10);
    expect(Math.max(...fake.gains[before]!.gain.peaks)).toBeLessThanOrEqual(THUNDER_PEAK);
    expect(THUNDER_PEAK).toBeLessThanOrEqual(0.1);
    fake.sources[0]!.onended?.();
    expect(fake.sources[0]!.disconnected).toBe(1);
    // The same rumble every time.
    const again = makeFake();
    const e2 = createAudioEngine(() => again.ctx);
    await e2.start();
    e2.playSfx('thunder');
    expect(Array.from(again.buffers[0]!.data.slice(0, 50))).toEqual(Array.from(fake.buffers[0]!.data.slice(0, 50)));
  });

  it('uhoh is two triangle bells, E5 then C5, peak 0.08, each stopped within 0.7 s', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    await engine.start();
    engine.playSfx('uhoh');
    expect(fake.oscillators.map((o) => o.type)).toEqual(['triangle', 'triangle']);
    expect(fake.oscillators.map((o) => (o.frequency as unknown as { sets: Array<[number, number]> }).sets[0]![0])).toEqual([...UHOH_HZ]);
    for (const g of fake.gains.slice(1)) for (const p of g.gain.peaks) expect(p).toBeLessThanOrEqual(UHOH_PEAK);
    for (const o of fake.oscillators) expect(o.stopAt!).toBeLessThanOrEqual(0.7);
  });

  it('skips thunder but still plays the motif when the context has no buffer support', async () => {
    const fake = makeFake();
    const ctx = fake.ctx as unknown as Record<string, unknown>;
    delete ctx.createBuffer;
    const engine = createAudioEngine(() => fake.ctx);
    await engine.start();
    engine.playSfx('thunder');
    expect(fake.sources).toHaveLength(0);
    engine.playSfx('uhoh');
    expect(fake.oscillators).toHaveLength(2);
  });

  it('plays thunder now and the motif 0.3 s later when the haunted start tick rises, and only then', async () => {
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    await engine.start();
    engine.update({ scene: hauntedScene(false, 0, 0), evaluation: {}, muted: false });
    expect(fake.sources).toHaveLength(0);
    engine.update({ scene: hauntedScene(true, 1, 0), evaluation: {}, muted: false });
    expect(fake.sources).toHaveLength(1);
    expect(fake.sources[0]!.started).toEqual([0]);
    expect(fake.oscillators).toHaveLength(2);
    expect((fake.oscillators[0]!.frequency as unknown as { sets: Array<[number, number]> }).sets[0]![1]).toBeCloseTo(0.3, 10);
    engine.update({ scene: hauntedScene(true, 1, 0), evaluation: {}, muted: false });
    engine.update({ scene: hauntedScene(false, 1, 1), evaluation: {}, muted: false });
    expect(fake.sources).toHaveLength(1);
    expect(fake.oscillators).toHaveLength(2);
    for (const o of fake.oscillators) expect(o.stopAt!).toBeLessThanOrEqual(0.3 + 0.18 + 0.45 + 0.05 + 1e-9);
  });

  it('plays no haunted sound before the first gesture and makes it silent when muted', async () => {
    const early = makeFake();
    const e1 = createAudioEngine(() => early.ctx);
    e1.update({ scene: hauntedScene(true, 1, 0), evaluation: {}, muted: false });
    expect(early.sources).toHaveLength(0);
    expect(early.oscillators).toHaveLength(0);
    const fake = makeFake();
    const engine = createAudioEngine(() => fake.ctx);
    await engine.start();
    engine.update({ scene: hauntedScene(true, 1, 0), evaluation: {}, muted: true });
    expect(fake.gains[0]!.gain.value).toBe(0);
  });

  it('passes no layers to the music while haunted and returns them after', async () => {
    const fake = makeFake();
    const timers = fakeTimers();
    const engine = createAudioEngine(() => fake.ctx, timers);
    await engine.start();
    const base: SceneState = scene([{ roomId: 'a', lit: true, value: 900 }]);
    const run = () => {
      for (let i = 0; i < 400; i += 1) {
        (fake.ctx as { currentTime: number }).currentTime += 0.05;
        timers.fire();
      }
    };
    const layerHz = valueToFrequency(900) / 2;
    const hasLayerSince = (from: number) =>
      fake.oscillators.slice(from).some((o) => {
        const hz = (o.frequency as unknown as { sets: Array<[number, number]> }).sets[0]![0];
        return Math.abs(hz - layerHz) < 1e-6 || Math.abs(hz - layerHz / 2) < 1e-6;
      });
    engine.update({ scene: { ...base, haunted: { active: true, loopRoomIds: [], startTick: 1, endTick: 0 } }, evaluation: {}, muted: false });
    const mark = fake.oscillators.length;
    run();
    expect(hasLayerSince(mark)).toBe(false);
    engine.update({ scene: { ...base, haunted: { active: false, loopRoomIds: [], startTick: 1, endTick: 1 } }, evaluation: {}, muted: false });
    const mark2 = fake.oscillators.length;
    run();
    expect(hasLayerSince(mark2)).toBe(true);
  });

  it('plays the haunted waltz an octave lower once haunted', async () => {
    const fake = makeFake();
    const timers = fakeTimers();
    const engine = createAudioEngine(() => fake.ctx, timers);
    await engine.start();
    engine.update({ scene: hauntedScene(true, 1, 0), evaluation: {}, muted: false });
    const spin = () => {
      for (let i = 0; i < 100; i += 1) {
        (fake.ctx as { currentTime: number }).currentTime += 0.05;
        timers.fire();
      }
    };
    spin(); // the bar already queued when the haunting began may still be calm
    const mark = fake.oscillators.length;
    spin();
    const hz = fake.oscillators.slice(mark).map((o) => (o.frequency as unknown as { sets: Array<[number, number]> }).sets[0]![0]);
    expect(hz.length).toBeGreaterThan(0);
    expect(hz.every((h) => h < 440)).toBe(true);
  });
  it('returns the music to calm when a reset clears the haunting without raising endTick (handover 21)', async () => {
    const fake = makeFake();
    const timers = fakeTimers();
    const engine = createAudioEngine(() => fake.ctx, timers);
    await engine.start();
    const spin = () => {
      for (let i = 0; i < 100; i += 1) {
        (fake.ctx as { currentTime: number }).currentTime += 0.05;
        timers.fire();
      }
    };
    const hzSince = (from: number) => fake.oscillators.slice(from).map((o) => (o.frequency as unknown as { sets: Array<[number, number]> }).sets[0]![0]);
    engine.update({ scene: hauntedScene(true, 1, 0), evaluation: {}, muted: false });
    spin();
    const hauntedMark = fake.oscillators.length;
    spin();
    expect(hzSince(hauntedMark).every((h) => h < 440)).toBe(true);
    // Restart, Start over or Free play: the scene is calm again but endTick did not rise.
    engine.update({ scene: hauntedScene(false, 1, 0), evaluation: {}, muted: false });
    spin(); // the bar already queued may still be haunted
    const calmMark = fake.oscillators.length;
    spin();
    const calm = hzSince(calmMark);
    expect(calm.length).toBeGreaterThan(0);
    expect(calm.some((h) => h >= 440)).toBe(true);
  });
});

describe('start() when the AudioContext cannot be built (handover 20, A8)', () => {
  it('resolves false instead of rejecting when the constructor throws', async () => {
    const engine = createAudioEngine(() => {
      throw new Error('NotSupportedError');
    });
    await expect(engine.start()).resolves.toBe(false);
    // Later calls do not throw either.
    expect(() => engine.playSfx('pop')).not.toThrow();
  });

  it('resolves false when node setup throws, and a later gesture can still start the sound', async () => {
    const fake = makeFake();
    let calls = 0;
    const engine = createAudioEngine(() => {
      calls += 1;
      if (calls === 1) {
        return {
          ...fake.ctx,
          createGain: () => {
            throw new Error('InvalidStateError');
          },
        } as AudioContextLike;
      }
      return fake.ctx;
    });
    await expect(engine.start()).resolves.toBe(false);
    await expect(engine.start()).resolves.toBe(true);
    expect(calls).toBe(2);
  });

  it('closes a context whose node setup threw, so gestures do not pile up contexts (handover 21)', async () => {
    const fake = makeFake();
    const closed: string[] = [];
    let calls = 0;
    const engine = createAudioEngine(() => {
      calls += 1;
      if (calls <= 2) {
        const id = `broken-${calls}`;
        return {
          ...fake.ctx,
          createGain: () => {
            throw new Error('InvalidStateError');
          },
          close: async () => {
            closed.push(id);
          },
        } as AudioContextLike;
      }
      return { ...fake.ctx, close: async () => { closed.push('kept'); } } as AudioContextLike;
    });
    await expect(engine.start()).resolves.toBe(false);
    await expect(engine.start()).resolves.toBe(false);
    expect(closed).toEqual(['broken-1', 'broken-2']);
    await expect(engine.start()).resolves.toBe(true);
    expect(closed).toEqual(['broken-1', 'broken-2']);
  });

  it('still resolves false when closing the failed context also fails (handover 21)', async () => {
    const engine = createAudioEngine(() => ({
      ...makeFake().ctx,
      createGain: () => {
        throw new Error('InvalidStateError');
      },
      close: () => Promise.reject(new Error('already closed')),
    }) as AudioContextLike);
    await expect(engine.start()).resolves.toBe(false);
  });
});
