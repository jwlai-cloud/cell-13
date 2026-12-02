// Game state store and evaluation pipeline (design "Data flow per Player action").
// Wiring code: value imports from evaluator, level and scene are allowed here. It owns cell text,
// selection, the level index and the reduced-motion and mute flags. Renderers never see cell text:
// they receive a Snapshot of evaluated and derived state.
//
//   commit -> evaluate -> checkObjectives -> deriveSceneState -> Ledger / Hotel / Audio / Auditor
import { evaluate } from '../evaluator/evaluate';
import type { CellAddress, Evaluation_Result } from '../evaluator/types';
import { checkObjectives, type ObjectiveReport } from '../level/objectives';
import type { LevelFailure, LevelSchema } from '../level/schema';
import { loadLevelFromJson } from '../level/validate';
import { deriveSceneState, type SceneState } from '../scene/deriveSceneState';

/** The Cell selected when a Level starts. */
export const START_SELECTION: CellAddress = 'B2';

/** Evaluated and derived state handed to every renderer. It carries no raw cell text. */
export type Snapshot = {
  level: LevelSchema;
  levelIndex: number;
  selection: CellAddress;
  result: Evaluation_Result;
  objectives: ObjectiveReport;
  scene: SceneState;
  /** The Night Auditor's note currently showing. */
  note: string;
  reducedMotion: boolean;
  muted: boolean;
};

/** Anything that reacts to a new Snapshot. Ledger, Hotel, Audio and Auditor adapters implement it. */
export type Renderer = { render(snapshot: Snapshot): void };

export type Renderers = {
  ledger: Renderer;
  hotel: Renderer;
  audio: Renderer;
  auditor: Renderer;
};

export type GameState = {
  getSnapshot(): Snapshot;
  /** Cell text for the Ledger's edit box. The only read access to raw text. */
  getCellText(address: CellAddress): string;
  /** Commit text to a Cell: evaluate once, then notify all renderers. Invalid addresses are ignored. */
  commit(address: CellAddress, text: string): void;
  select(address: CellAddress): void;
  setReducedMotion(on: boolean): void;
  setMuted(on: boolean): void;
};

export type CreateGameResult = { ok: true; game: GameState } | LevelFailure;

function inGrid(level: LevelSchema, address: CellAddress): boolean {
  const m = /^([A-Z])([1-9][0-9]*)$/.exec(address);
  if (!m) return false;
  const col = m[1]!.charCodeAt(0) - 'A'.charCodeAt(0);
  const row = Number(m[2]);
  return col < level.grid.columns && row >= 1 && row <= level.grid.rows;
}

/**
 * Build the store from Level JSON texts. Level 1 (index 0) is loaded through the validator;
 * an invalid Level comes back as a failure naming the exact field, never as an exception.
 */
export function createGameState(
  levelTexts: readonly string[],
  renderers: Renderers,
  options: { reducedMotion?: boolean; muted?: boolean } = {},
): CreateGameResult {
  const first = levelTexts[0];
  const loaded = loadLevelFromJson(first ?? '');
  if (!loaded.ok) return loaded;

  const level = loaded.level;
  const levelIndex = 0;
  const cellTexts = new Map<CellAddress, string>(Object.entries(level.initialCells));
  let selection: CellAddress = START_SELECTION;
  let reducedMotion = options.reducedMotion ?? false;
  let muted = options.muted ?? false;
  let flickerTick = 0;
  const note = level.notes.opening;

  let snapshot = build();

  function build(): Snapshot {
    const result = evaluate(cellTexts, level.grid);
    const objectives = checkObjectives(level, result);
    const scene = deriveSceneState(level, result, objectives, flickerTick, false);
    return { level, levelIndex, selection, result, objectives, scene, note, reducedMotion, muted };
  }

  function notify(): void {
    renderers.ledger.render(snapshot);
    renderers.hotel.render(snapshot);
    renderers.audio.render(snapshot);
    renderers.auditor.render(snapshot);
  }

  const game: GameState = {
    getSnapshot: () => snapshot,
    getCellText: (address) => cellTexts.get(address) ?? '',
    commit(address, text) {
      if (!inGrid(level, address)) return;
      if (text === '') cellTexts.delete(address);
      else cellTexts.set(address, text);
      snapshot = build();
      notify();
    },
    select(address) {
      if (!inGrid(level, address) || address === selection) return;
      selection = address;
      snapshot = { ...snapshot, selection };
      notify();
    },
    setReducedMotion(on) {
      reducedMotion = on;
      snapshot = { ...snapshot, reducedMotion };
      notify();
    },
    setMuted(on) {
      muted = on;
      snapshot = { ...snapshot, muted };
      notify();
    },
  };

  notify();
  return { ok: true, game };
}
