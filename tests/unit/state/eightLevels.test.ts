// The eight-Level order (More rounds brief): the Goal_Bar reads "Level N of 8" and every debug start
// `?level=1..8&solved=1` opens the right Level with its Stored_Solution applied.
import { describe, expect, it } from 'vitest';
import { createGameState } from '../../../src/state/gameState';
import { parseDebugQuery } from '../../../src/state/debugQuery';
import { goalBarTitle } from '../../../src/ui/ledger/goalBar';
import level1Text from '../../../levels/level-1.json?raw';
import level2Text from '../../../levels/level-2.json?raw';
import level3Text from '../../../levels/level-3.json?raw';
import level4Text from '../../../levels/level-4.json?raw';
import level5Text from '../../../levels/level-5.json?raw';
import level6Text from '../../../levels/level-6.json?raw';
import level7Text from '../../../levels/level-7.json?raw';
import level8Text from '../../../levels/level-8.json?raw';

const TEXTS = [level1Text, level2Text, level3Text, level4Text, level5Text, level6Text, level7Text, level8Text];
const NAMES = ['Lights On', 'The Corridor', 'The Chain', 'The Long Table', 'The Loop', 'The Tower', 'The Séance', 'Cell 13'];
const quiet = { render: () => undefined };

function start(search: string) {
  const debug = parseDebugQuery(search);
  const made = createGameState(TEXTS, { ledger: quiet, hotel: quiet, audio: quiet, auditor: quiet }, {
    startLevelIndex: debug.level - 1,
    solved: debug.solved,
  });
  if (!made.ok) throw new Error(made.reason);
  return made.game.getSnapshot();
}

describe('eight Levels', () => {
  for (let n = 1; n <= 8; n += 1) {
    it(`?level=${n} opens "${NAMES[n - 1]}" and the Goal_Bar reads "Level ${n} of 8"`, () => {
      const s = start(`?level=${n}&title=0`);
      expect(s.levelCount).toBe(8);
      expect(s.goals.levelNumber).toBe(n);
      expect(goalBarTitle(s.goals)).toBe(`Level ${n} of 8 \u2014 ${NAMES[n - 1]}`);
      expect(s.objectives.allMet).toBe(false);
    });

    it(`?level=${n}&solved=1 applies the Stored_Solution of Level ${n}`, () => {
      expect(start(`?level=${n}&solved=1&title=0`).objectives.allMet).toBe(true);
    });
  }

  it('opens Level 5 "The Loop" and Level 7 "The Séance" haunted, and no other Level', () => {
    const haunted = TEXTS.map((_, i) => start(`?level=${i + 1}`).scene.haunted.active);
    expect(haunted).toEqual([false, false, false, false, true, false, true, false]);
  });
});
