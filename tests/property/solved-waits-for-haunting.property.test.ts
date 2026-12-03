// Property 29: The solved hook waits for the haunting to end
// **Validates: Requirements 2.7, 9.11**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { createGameState, type Renderers, type Snapshot } from '../../src/state/gameState';
import level1Text from '../../levels/level-1.json?raw';

const renderers: Renderers = {
  ledger: { render: () => {} },
  hotel: { render: () => {} },
  audio: { render: () => {} },
  auditor: { render: () => {} },
};

const addresses = ['A1', 'B1', 'C1', 'B2'] as const;
const texts = ['', '0', '5', '9', '=A1', '=B1', '=C1', '=B2', 'x'] as const;
const commitArb = fc.tuple(fc.constantFrom(...addresses), fc.constantFrom(...texts));

describe('Property 29: solved waits for the haunting to end', () => {
  it('fires at most once, never while haunted, and at the first calm solved snapshot', () => {
    fc.assert(
      fc.property(fc.array(commitArb, { maxLength: 25 }), (commits) => {
        const fired: Snapshot[] = [];
        const created = createGameState([level1Text], renderers, {
          hooks: { onSolved: (s) => void fired.push(s) },
        });
        if (!created.ok) throw new Error('level 1 must load');
        const game = created.game;
        let expectedAt = -1;
        commits.forEach(([address, text], index) => {
          game.commit(address, text);
          const s = game.getSnapshot();
          if (expectedAt < 0 && s.objectives.allMet && !s.scene.haunted.active) expectedAt = index;
          // Never fires while haunted, and the count matches the first calm solved snapshot.
          expect(fired.length).toBe(expectedAt >= 0 && index >= expectedAt ? 1 : 0);
          if (s.scene.haunted.active) expect(fired.every((f) => !f.scene.haunted.active)).toBe(true);
        });
        expect(fired.length).toBeLessThanOrEqual(1);
      }),
      { numRuns: 200 },
    );
  });
});
