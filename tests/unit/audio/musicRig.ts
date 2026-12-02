import type { AudioContextLike, GainLike, OscillatorLike, ParamLike } from '../../../src/audio/engine';
import { TIMER_MS, createMusicScheduler } from '../../../src/audio/music';
type FakeParam = ParamLike & { calls: Array<{ kind: string; value: number; time: number }> };
function param(): FakeParam {
  const calls: FakeParam['calls'] = [];
  return {
    value: 0,
    calls,
    setValueAtTime(value, time) {
      calls.push({ kind: 'set', value, time });
    },
    linearRampToValueAtTime(value, time) {
      calls.push({ kind: 'linear', value, time });
    },
    exponentialRampToValueAtTime(value, time) {
      calls.push({ kind: 'exp', value, time });
    },
  };
}

export type FakeOsc = OscillatorLike & {
  frequency: FakeParam;
  startAt: number | undefined;
  stopAt: number | undefined;
  stopCalls: number;
  disconnects: number;
};
export type FakeGain = GainLike & { gain: FakeParam; disconnects: number };

/** Fake browser API: a clock we advance by hand and a timer we fire by hand. Only WebAudio is faked. */
export function makeMusicRig() {
  const oscs: FakeOsc[] = [];
  const gains: FakeGain[] = [];
  const clock = { t: 0 };
  const ctx: AudioContextLike = {
    state: 'running',
    get currentTime() {
      return clock.t;
    },
    destination: {},
    async resume() {},
    createOscillator() {
      const o: FakeOsc = {
        type: 'sine',
        frequency: param(),
        startAt: undefined,
        stopAt: undefined,
        stopCalls: 0,
        disconnects: 0,
        onended: null,
        connect() {},
        disconnect() {
          this.disconnects += 1;
        },
        start(when) {
          this.startAt = when;
        },
        stop(when) {
          this.stopCalls += 1;
          this.stopAt = when ?? clock.t;
        },
      };
      oscs.push(o);
      return o;
    },
    createGain() {
      const g: FakeGain = {
        gain: param(),
        disconnects: 0,
        connect() {},
        disconnect() {
          this.disconnects += 1;
        },
      };
      gains.push(g);
      return g;
    },
  };
  const bus = ctx.createGain() as FakeGain;
  gains.length = 0;
  const timers = { cb: null as null | (() => void), ms: 0, cleared: 0 };
  const scheduler = createMusicScheduler({
    ctx,
    out: bus,
    now: () => clock.t,
    setTimer(cb, ms) {
      timers.cb = cb;
      timers.ms = ms;
      return 1;
    },
    clearTimer() {
      timers.cb = null;
      timers.cleared += 1;
    },
  });
  /** Advance the clock in timer steps, firing the timer and ending notes whose stop time has passed. */
  function advance(seconds: number) {
    const steps = Math.round(seconds / (TIMER_MS / 1000));
    for (let i = 0; i < steps; i += 1) {
      clock.t += TIMER_MS / 1000;
      for (const o of oscs) {
        if (o.stopAt !== undefined && o.stopAt <= clock.t && o.onended) {
          const fn = o.onended;
          o.onended = null;
          fn();
        }
      }
      timers.cb?.();
    }
  }
  return { scheduler, oscs, gains, bus, clock, timers, advance };
}
