import { describe, expect, it } from 'vitest';
import { nextPhase, type FlowEvent, type Phase } from '../../../src/state/flow';

describe('nextPhase', () => {
  it('follows the phase diagram', () => {
    expect(nextPhase('title', { type: 'start' })).toBe('playing');
    expect(nextPhase('playing', { type: 'solved' })).toBe('complete');
    expect(nextPhase('complete', { type: 'next', hasNextLevel: true })).toBe('playing');
    expect(nextPhase('complete', { type: 'next', hasNextLevel: false })).toBe('end');
    expect(nextPhase('end', { type: 'playAgain' })).toBe('playing');
    expect(nextPhase('title', { type: 'openSandbox' })).toBe('sandbox');
  });

  it('opens the sandbox only from the title (the Free play link), never from the end card', () => {
    for (const p of ['playing', 'complete', 'end', 'sandbox'] as Phase[]) {
      expect(nextPhase(p, { type: 'openSandbox' })).toBe(p);
    }
  });

  it('plays again only from the end card', () => {
    for (const p of ['title', 'playing', 'complete', 'sandbox'] as Phase[]) {
      expect(nextPhase(p, { type: 'playAgain' })).toBe(p);
    }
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

  it('goes back to the title on menu only from play or free play (handover 19)', () => {
    expect(nextPhase('playing', { type: 'menu' })).toBe('title');
    expect(nextPhase('sandbox', { type: 'menu' })).toBe('title');
    for (const p of ['title', 'complete', 'end'] as Phase[]) expect(nextPhase(p, { type: 'menu' })).toBe(p);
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
    for (const e of events) {
      const want = e.type === 'start' ? 'playing' : e.type === 'openSandbox' ? 'sandbox' : 'title';
      expect(nextPhase('title', e)).toBe(want);
    }
  });
});
