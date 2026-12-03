import { describe, expect, it } from 'vitest';
import { ATTACK_S, FADE_S, LOOKAHEAD_S, START_DELAY_S, TIMER_MS } from '../../../src/audio/music';
import { MUSIC_BUS_GAIN, NOTE_PEAK, SECONDS_PER_BAR, MAX_NOTE_SECONDS, barSeconds, melodyNotes } from '../../../src/audio/score';
import { makeMusicRig } from './musicRig';

describe('Music_Scheduler', () => {
  it('uses a 50 ms timer and schedules nothing before start', () => {
    const rig = makeMusicRig();
    expect(rig.timers.cb).toBeNull();
    expect(rig.oscs).toHaveLength(0);
    rig.scheduler.start();
    expect(rig.timers.ms).toBe(50);
  });

  it('schedules notes no further than 0.2 s ahead of the clock', () => {
    const rig = makeMusicRig();
    rig.scheduler.start();
    for (let i = 0; i < 60; i += 1) {
      rig.advance(TIMER_MS / 1000);
      for (const o of rig.oscs) expect(o.startAt!).toBeLessThanOrEqual(rig.clock.t + LOOKAHEAD_S + 1e-9);
    }
    expect(rig.oscs.length).toBeGreaterThan(0);
  });

  it('gives each note a 0.03 s attack and an exponential release, stopped after its end', () => {
    const rig = makeMusicRig();
    rig.scheduler.start();
    rig.advance(1);
    const g = rig.gains[0]!;
    const kinds = g.gain.calls.map((c) => c.kind);
    expect(kinds).toEqual(['set', 'linear', 'exp']);
    const [, attack, release] = g.gain.calls;
    expect(attack!.time - g.gain.calls[0]!.time).toBeCloseTo(ATTACK_S, 9);
    expect(release!.value).toBeLessThan(0.001);
    const osc = rig.oscs[0]!;
    expect(osc.stopAt!).toBeGreaterThan(release!.time);
    expect(['sine', 'triangle']).toContain(osc.type);
  });

  it('plays the melody at fixed bar times from the start with no drift across loops', () => {
    const rig = makeMusicRig();
    rig.scheduler.start();
    rig.advance(SECONDS_PER_BAR * 25);
    const firstOfBar = (bar: number) =>
      rig.oscs.filter((o) => Math.abs(o.startAt! - (START_DELAY_S + bar * SECONDS_PER_BAR)) < 1e-9);
    expect(firstOfBar(0).length).toBeGreaterThan(0);
    expect(firstOfBar(12).length).toBe(firstOfBar(0).length);
    expect(firstOfBar(24).length).toBe(firstOfBar(0).length);
  });

  it('applies new lit values at the next bar line, not mid-bar', () => {
    const rig = makeMusicRig();
    rig.scheduler.start();
    rig.advance(0.5);
    const before = rig.oscs.length;
    rig.scheduler.setLitValues([5, 9]);
    rig.advance(SECONDS_PER_BAR - 0.5 - START_DELAY_S - 0.3);
    const midBarLayers = rig.oscs.slice(before).filter((o) => o.type === 'triangle');
    expect(midBarLayers).toHaveLength(0);
    rig.advance(1);
    expect(rig.oscs.some((o) => o.type === 'triangle')).toBe(true);
  });

  it('setEnabled(false) fades the bus in 0.5 s and then stops every node', () => {
    const rig = makeMusicRig();
    rig.scheduler.start();
    rig.advance(1);
    expect(rig.scheduler.liveNodeCount()).toBeGreaterThan(0);
    const t = rig.clock.t;
    rig.scheduler.setEnabled(false);
    const ramp = rig.bus.gain.calls.find((c) => c.kind === 'linear' && c.value === 0);
    expect(ramp!.time).toBeCloseTo(t + FADE_S, 9);
    rig.advance(FADE_S - 0.1);
    expect(rig.scheduler.liveNodeCount()).toBeGreaterThan(0);
    rig.advance(0.2);
    expect(rig.scheduler.liveNodeCount()).toBe(0);
    expect(rig.timers.cb).toBeNull();
  });

  it('setEnabled(true) after a fade starts the music again', () => {
    const rig = makeMusicRig();
    rig.scheduler.start();
    rig.advance(0.5);
    rig.scheduler.setEnabled(false);
    rig.advance(1);
    const count = rig.oscs.length;
    rig.scheduler.setEnabled(true);
    rig.advance(0.5);
    expect(rig.oscs.length).toBeGreaterThan(count);
    expect(rig.bus.gain.calls.at(-1)!.value).toBeGreaterThan(0);
  });

  it('stop() stops and disconnects every live node and is idempotent', () => {
    const rig = makeMusicRig();
    rig.scheduler.start();
    rig.advance(2);
    const live = rig.oscs.filter((o) => o.onended);
    expect(live.length).toBeGreaterThan(0);
    rig.scheduler.stop();
    expect(rig.scheduler.liveNodeCount()).toBe(0);
    for (const o of live) {
      expect(o.stopCalls).toBeGreaterThan(0);
      expect(o.disconnects).toBeGreaterThan(0);
    }
    const cleared = rig.timers.cleared;
    rig.scheduler.stop();
    expect(rig.scheduler.liveNodeCount()).toBe(0);
    expect(rig.timers.cleared).toBe(cleared);
  });

  it('removes finished notes from the live set', () => {
    const rig = makeMusicRig();
    rig.scheduler.start();
    rig.advance(SECONDS_PER_BAR * 6);
    expect(rig.oscs.length).toBeGreaterThan(rig.scheduler.liveNodeCount() / 2);
    expect(rig.scheduler.liveNodeCount() / 2).toBeLessThan(10);
  });

  it('keeps the bus cap: scheduled note gains never exceed NOTE_PEAK', () => {
    const rig = makeMusicRig();
    rig.scheduler.setLitValues([1, 50, 200, 400, 600, 800, 900, 999, 5, 6]);
    rig.scheduler.start();
    rig.advance(SECONDS_PER_BAR * 3);
    for (const g of rig.gains) for (const c of g.gain.calls) expect(c.value).toBeLessThanOrEqual(NOTE_PEAK);
    expect(MUSIC_BUS_GAIN).toBeLessThanOrEqual(0.35);
    expect(MAX_NOTE_SECONDS).toBe(2);
  });

  it('setHaunted switches the waltz at the next bar line with no gap or overlap', () => {
    const rig = makeMusicRig();
    rig.scheduler.start();
    rig.advance(0.5);
    rig.scheduler.setHaunted(true);
    rig.advance(14);
    const calmBar = barSeconds('calm');
    const hauntedBar = barSeconds('haunted');
    const starts = (t: number) => rig.oscs.filter((o) => Math.abs(o.startAt! - t) < 1e-9);
    const bar1 = START_DELAY_S + calmBar; // the bar after the switch call, already prepared as haunted
    const bar2 = bar1 + hauntedBar;
    const bar3 = bar2 + hauntedBar;
    const hzAt = (t: number) => starts(t).map((o) => o.frequency.calls[0]!.value);
    const haunted = melodyNotes('haunted');
    const calm = melodyNotes('calm');
    // Bar 0 was queued before the call, so it stays calm; bars 1 to 3 are haunted and abut exactly.
    expect(hzAt(START_DELAY_S)).toContain(calm[0]!.hz);
    expect(hzAt(bar1)).toContain(haunted.find((n) => n.beat === 3)!.hz);
    expect(hzAt(bar2)).toContain(haunted.find((n) => n.beat === 6)!.hz);
    expect(hzAt(bar3)).toContain(haunted.find((n) => n.beat === 9)!.hz);
  });

  it('setHaunted(false) returns to the calm waltz at a bar line, and stop() leaves no node', () => {
    const rig = makeMusicRig();
    rig.scheduler.setHaunted(true);
    rig.scheduler.start();
    rig.advance(1);
    expect(rig.oscs[0]!.frequency.calls[0]!.value).toBeCloseTo(melodyNotes('haunted')[0]!.hz, 9);
    rig.scheduler.setHaunted(false);
    const mark = rig.oscs.length;
    rig.advance(barSeconds('haunted') * 2);
    const late = rig.oscs.slice(mark).map((o) => o.frequency.calls[0]!.value);
    expect(late.some((hz) => hz >= 400)).toBe(true);
    rig.scheduler.stop();
    expect(rig.scheduler.liveNodeCount()).toBe(0);
  });

  it('never lets a haunted note outlast MAX_NOTE_SECONDS', () => {
    const rig = makeMusicRig();
    rig.scheduler.setHaunted(true);
    rig.scheduler.start();
    rig.advance(barSeconds('haunted') * 12);
    rig.oscs.forEach((_, i) => {
      const calls = rig.gains[i]!.gain.calls;
      expect(calls[calls.length - 1]!.time - calls[0]!.time).toBeLessThanOrEqual(MAX_NOTE_SECONDS + 1e-9);
    });
  });
});
