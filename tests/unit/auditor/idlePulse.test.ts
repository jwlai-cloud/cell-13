import { describe, expect, it } from 'vitest';
import mainSource from '../../../src/main.ts?raw';
import gameStateSource from '../../../src/state/gameState.ts?raw';

// Mansion Requirement 17.6 changes the Spec 1 rule: the 20 s idle timer plays the nudge bell and pulses the
// Hint_Button; it no longer opens the hint by itself.
describe('idle timer: pulse, never open the hint', () => {
  it('onIdle plays the nudge and calls pulseHint, not showHint', () => {
    const start = mainSource.indexOf('const idle = createIdleTimer({');
    expect(start).toBeGreaterThan(-1);
    const block = mainSource.slice(start, mainSource.indexOf('});', start));
    expect(block).toContain("engine?.playSfx('nudge')");
    expect(block).toContain('game?.pulseHint()');
    expect(block).not.toContain('showHint');
  });

  it('the store clock is injected from main.ts', () => {
    expect(mainSource).toContain('now: () => performance.now()');
    expect(gameStateSource).toContain('now?: () => number');
  });
});
