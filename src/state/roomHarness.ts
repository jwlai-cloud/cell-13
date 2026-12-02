// Dev harness for task 5.5. Renders Level 1's Room dark or lit through the real pipeline
// (evaluate, objectives, deriveSceneState, Hotel) so the first Room can be screenshotted
// before the Ledger exists. Opened with ?harness=room (dark) or ?harness=room&cell=5 (lit).
// Wiring code: value imports from evaluator/level/scene are allowed here.
import level1Text from '../../levels/level-1.json?raw';
import { evaluate } from '../evaluator/evaluate';
import { loadLevelFromJson } from '../level/validate';
import { checkObjectives } from '../level/objectives';
import { deriveSceneState } from '../scene/deriveSceneState';
import { createHotel } from '../ui/hotel/Hotel';

export function startRoomHarness(app: HTMLElement, search: URLSearchParams): void {
  const loaded = loadLevelFromJson(level1Text);
  if (!loaded.ok) {
    app.textContent = `Level rejected at ${loaded.fieldPath}: ${loaded.reason}`;
    return;
  }
  const level = loaded.level;
  document.body.style.margin = '0';
  document.body.style.background = '#101923';
  const width = window.innerWidth;
  const height = window.innerHeight;
  const hotel = createHotel(app, width, height);
  hotel.loadLevel(level);
  if (search.get('reduced') === '1') hotel.setReducedMotion(true);

  const cellTexts = new Map<string, string>();
  const text = search.get('cell');
  if (text !== null) cellTexts.set('B2', text);
  const result = evaluate(cellTexts, level.grid);
  const report = checkObjectives(level, result);
  hotel.update(deriveSceneState(level, result, report, 0, false));
  window.addEventListener('resize', () => hotel.resize(window.innerWidth, window.innerHeight));
}
