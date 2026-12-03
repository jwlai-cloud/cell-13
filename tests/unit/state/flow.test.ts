import { describe, expect, it } from 'vitest';
import { nextPhase, type FlowEvent, type Phase } from '../../../src/state/flow';

describe('nextPhase', () => {
  it('follows the phase diagram', () => {
    expect(nextPhase('title', { type: 'start' })).toBe('playing');
    expect(nextPhase('playing', { type: 'solved' })).toBe('complete');
    expect(nextPhase('complete', { type: 'next', hasNextLevel: true })).toBe('playing');
    expect(nextPhase('complete', { type: 'next', hasNextLevel: false })).toBe('end');
    expect(nextPhase('end', { type: 'openSandbox' })).toBe('sandbox');
  });

  it('sends a finale solve straight to the end, skipping the complete card', () => {
    expect(nextPhase('playing', { type: 'solved', finale: true })).toBe('end');
    expect(nextPhase('playing', { type: 'solved', finale: false })).toBe('complete');
    expect(nextPhase('playing', { type: 'solved' })).toBe('complete');
  });

  it('ignores a finale solve outside play', () => {
    for (const p of ['title', 'complete', 'end', 'sandbox'] as Phase[]) {
      expect(nextPhase(p, { type: 'solved', finale: true })).toBe(p);
    }
  });

  it('keeps restart in place', () => {
    for (const p of ['playing', 'sandbox'] as Phase[]) expect(nextPhase(p, { type: 'restart' })).toBe(p);
  });

  it('leaves the phase unchanged for events that do not apply', () => {
    const events: FlowEvent[] = [
      { type: 'start' },
      { type: 'solved' },
      { type: 'next', hasNextLevel: true },
      { type: 'openSandbox' },
    ];
    expect(nextPhase('title', { type: 'solved' })).toBe('title');
    expect(nextPhase('playing', { type: 'start' })).toBe('playing');
    expect(nextPhase('playing', { type: 'next', hasNextLevel: true })).toBe('playing');
    expect(nextPhase('complete', { type: 'solved' })).toBe('complete');
    expect(nextPhase('end', { type: 'start' })).toBe('end');
    expect(nextPhase('sandbox', { type: 'solved' })).toBe('sandbox');
    for (const e of events) expect(nextPhase('title', e)).toBe(e.type === 'start' ? 'playing' : 'title');
  });
});
