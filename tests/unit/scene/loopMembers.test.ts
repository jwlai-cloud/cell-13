// Every Room on a loop joins the loop ring and its key glows red (handover 20, part C). Before the fix the
// evaluator missed C1 on the loop A1 -> C1 -> B1 -> A1, so room C1 had no ring and no red glow.
import { describe, expect, it } from 'vitest';
import level7 from '../../../levels/level-7.json?raw';
import { createGameState, type Renderers } from '../../../src/state/gameState';

describe('loop rooms follow every Cell that can reach itself', () => {
  it('puts all three rooms of A1 =SUM(B1:C1), B1 =A1, C1 =B1 on the ring', () => {
    const none = { render: () => {} };
    const renderers: Renderers = { ledger: none, hotel: none, audio: none, auditor: none };
    const created = createGameState([level7], renderers, { now: () => 0 });
    if (!created.ok) throw new Error('level rejected');
    const game = created.game;
    game.commit('A1', '=SUM(B1:C1)');
    game.commit('B1', '=A1');
    game.commit('C1', '=B1');
    const s = game.getSnapshot();
    // The Ledger's red glow reads `result.cycleMembers`; the Hotel's ring reads `scene.haunted.loopRoomIds`.
    expect(s.result.cycleMembers).toEqual(['A1', 'B1', 'C1']);
    expect(s.scene.haunted.active).toBe(true);
    expect([...s.scene.haunted.loopRoomIds].sort()).toEqual(['room-a1', 'room-b1', 'room-c1']);
  });
});
