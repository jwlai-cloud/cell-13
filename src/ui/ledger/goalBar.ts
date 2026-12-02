// Goal bar: "Level N of M — Name" and one row per Goal_Item with a tick glyph.
// It reads a GoalList (built by the pure buildGoalList) and never touches cell text or the evaluator.
// A newly done row plays a 0.4 s tick animation (none under reduced motion) and is announced
// through the Live_Region as "<label>, done". An undone row loses its tick at once, no animation.
import type { GoalList } from '../../level/goals';
import { FREE_PLAY_LABEL } from '../../auditor/uiCopy';

/** Length of the tick animation in seconds (Requirement 3.5: at most 0.5 s). */
export const TICK_SECONDS = 0.4;

/** Glyphs: a checked and an empty box, so the state is never shown by colour alone. */
export const TICK_DONE = '\u2611';
export const TICK_TODO = '\u2610';

export type GoalBarDeps = {
  /** Announce text through the Live_Region. */
  announce: (text: string) => void;
};

export type GoalBar = {
  readonly element: HTMLElement;
  render(goals: GoalList, reducedMotion: boolean): void;
};

/** The heading text: "Level N of M — Name", or "Free play" when the Level has no number. */
export function goalBarTitle(goals: Pick<GoalList, 'levelNumber' | 'levelCount' | 'levelName'>): string {
  if (goals.levelNumber === null) return FREE_PLAY_LABEL;
  return `Level ${goals.levelNumber} of ${goals.levelCount} \u2014 ${goals.levelName}`;
}

/** Ids of items that went from unmet to met between two lists of the same Level. */
export function newlyDone(prev: ReadonlyMap<string, boolean>, goals: GoalList): string[] {
  return goals.items.filter((item) => item.done && prev.get(item.id) === false).map((item) => item.id);
}

export const GOAL_BAR_CSS = `
.c13-goalbar { box-sizing: border-box; min-height: 44px; padding: 6px 10px; background: #fbf5e2;
  border: 3px solid #b58a51; border-radius: 12px; color: #2a2118; font: 400 16px "JetBrains Mono", monospace; }
.c13-goalbar .c13-goal-title { margin: 0; font: 700 16px "JetBrains Mono", monospace; line-height: 1.3; }
.c13-goalbar ul { list-style: none; margin: 4px 0 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
.c13-goalbar li { display: flex; gap: 8px; align-items: flex-start; font-size: 16px; line-height: 1.3; }
.c13-goalbar .c13-tick { flex: none; display: inline-block; font-size: 20px; line-height: 1; }
.c13-goalbar li.c13-done .c13-goal-text { text-decoration: underline wavy #3a8f5a; }
.c13-goalbar li.c13-tick-anim .c13-tick { animation: c13-tick-pop ${TICK_SECONDS}s ease-out both; }
@keyframes c13-tick-pop { 0% { transform: scale(0.4) rotate(-20deg); } 60% { transform: scale(1.4) rotate(6deg); }
  100% { transform: scale(1) rotate(0); } }
`;

export function createGoalBar(deps: GoalBarDeps): GoalBar {
  const element = document.createElement('div');
  element.className = 'c13-goalbar';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'Goals');
  const title = document.createElement('p');
  title.className = 'c13-goal-title';
  const list = document.createElement('ul');
  element.append(title, list);

  let lastLevel = '';
  let previous = new Map<string, boolean>();

  return {
    element,
    render(goals, reducedMotion) {
      const levelKey = `${goals.levelNumber ?? 'free'}:${goals.levelName}`;
      // A new Level never announces or animates: there is no earlier state to compare with.
      const done = levelKey === lastLevel ? newlyDone(previous, goals) : [];
      title.textContent = goalBarTitle(goals);
      list.replaceChildren();
      for (const item of goals.items) {
        const row = document.createElement('li');
        const justDone = done.includes(item.id);
        row.className = [item.done ? 'c13-done' : '', justDone && !reducedMotion ? 'c13-tick-anim' : '']
          .filter(Boolean)
          .join(' ');
        row.setAttribute('data-goal', item.id);
        row.setAttribute('data-done', String(item.done));
        const tick = document.createElement('span');
        tick.className = 'c13-tick';
        tick.setAttribute('aria-hidden', 'true');
        tick.textContent = item.done ? TICK_DONE : TICK_TODO;
        const text = document.createElement('span');
        text.className = 'c13-goal-text';
        text.textContent = item.text;
        row.append(tick, text);
        list.appendChild(row);
      }
      for (const id of done) {
        const item = goals.items.find((g) => g.id === id);
        if (item) deps.announce(`${item.text}, done`);
      }
      lastLevel = levelKey;
      previous = new Map(goals.items.map((item) => [item.id, item.done]));
    },
  };
}
