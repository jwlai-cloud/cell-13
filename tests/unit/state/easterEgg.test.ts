import { describe, expect, it } from 'vitest';
import level1 from '../../../levels/level-1.json?raw';
import level2 from '../../../levels/level-2.json?raw';
import { createGameState, type GameState, type Renderers } from '../../../src/state/gameState';
import { EASTER_EGG_SECONDS, easterEggLightScale } from '../../../src/ui/hotel/parts/easterEgg';

function start(): GameState {
  const noop = { render: () => undefined };
  const renderers: Renderers = { ledger: noop, hotel: noop, audio: noop, auditor: noop };
  const created = createGameState([level1, level2], renderers);
  if (!created.ok) throw new Error(`level rejected at ${created.fieldPath}`);
  return created.game;
}

describe('Easter egg: committing 13 (Requirements 12.10, 12.11, 14.9, 16.9)', () => {
  it('evaluates 13 as an ordinary number and lights the Room', () => {
    const game = start();
    game.commit('B2', '13');
    const s = game.getSnapshot();
    expect(s.result.values.get('B2')).toBe(13);
    expect(s.result.diagnostics).toHaveLength(0);
    expect(s.scene.rooms[0]).toMatchObject({ lit: true, value: 13 });
  });

  it('shows the Auditor note containing the exact phrase', () => {
    const game = start();
    game.commit('B2', '13');
    expect(game.getSnapshot().note).toContain('We do not say that number here.');
  });

  it('bumps the flicker tick once per committed 13 and not for other input', () => {
    const game = start();
    expect(game.getSnapshot().scene.easterEggFlickerTick).toBe(0);
    game.commit('B2', '5');
    expect(game.getSnapshot().scene.easterEggFlickerTick).toBe(0);
    game.commit('B2', '13');
    expect(game.getSnapshot().scene.easterEggFlickerTick).toBe(1);
    game.select('A1');
    expect(game.getSnapshot().scene.easterEggFlickerTick).toBe(1);
    game.commit('A1', '13');
    expect(game.getSnapshot().scene.easterEggFlickerTick).toBe(2);
  });

  it('keeps accepting input after 13', () => {
    const game = start();
    game.commit('B2', '13');
    game.commit('B2', '7');
    expect(game.getCellText('B2')).toBe('7');
    expect(game.getSnapshot().result.values.get('B2')).toBe(7);
    expect(game.getSnapshot().scene.easterEggFlickerTick).toBe(1);
    game.commit('A1', 'x');
    expect(game.getSnapshot().result.diagnostics.length).toBeGreaterThan(0);
    game.commit('A1', '');
    expect(game.getSnapshot().result.diagnostics).toHaveLength(0);
  });
});

describe('easterEggLightScale', () => {
  it('dips visibly inside the 1 s window and is 1 outside it', () => {
    let min = 1;
    for (let t = 0; t < EASTER_EGG_SECONDS; t += 0.005) min = Math.min(min, easterEggLightScale(t));
    expect(min).toBeLessThan(0.3);
    expect(easterEggLightScale(EASTER_EGG_SECONDS)).toBe(1);
    expect(easterEggLightScale(5)).toBe(1);
    expect(easterEggLightScale(-1)).toBe(1);
  });

  it('is deterministic and stays within 0.05 to 1', () => {
    for (let t = 0; t < EASTER_EGG_SECONDS; t += 0.01) {
      const v = easterEggLightScale(t);
      expect(v).toBe(easterEggLightScale(t));
      expect(v).toBeGreaterThanOrEqual(0.05);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});
