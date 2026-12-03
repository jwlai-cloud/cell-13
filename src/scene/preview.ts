// Draft preview (Mansion design C, Requirement 15.7 to 15.9). Pure. It evaluates a copy of the Cell texts
// with the Draft and reports what the commit would do: the value, the lit flag and the new corridors.
// The real Cell texts are never touched, and a Draft that does not parse or leaves a Cycle shows nothing.
import { evaluate } from '../evaluator/evaluate';
import type { CellAddress } from '../evaluator/types';
import type { LevelSchema } from '../level/schema';
import { corridorsFor, type PreviewSceneState, type SceneState } from './deriveSceneState';

export function previewScene(
  level: LevelSchema,
  cellTexts: ReadonlyMap<CellAddress, string>,
  current: Pick<SceneState, 'corridors'>,
  cell: CellAddress,
  draft: string,
): PreviewSceneState | null {
  if (draft.trim() === '' || draft === (cellTexts.get(cell) ?? '')) return null;
  const copy = new Map(cellTexts);
  copy.set(cell, draft);
  const result = evaluate(copy, level.grid);
  const roomId = level.rooms.find((r) => r.cell === cell)?.id ?? null;
  const broken =
    result.cycleMembers.length > 0 || result.diagnostics.some((d) => d.address === cell && (d.kind === 'parse' || d.kind === 'range'));
  if (broken) return { cell, roomId, value: null, lit: false, corridors: [] };
  const value = result.values.get(cell) ?? 0;
  const have = new Set(current.corridors.map((c) => `${c.fromRoomId}\u0000${c.toRoomId}`));
  const corridors = corridorsFor(level, result).filter(
    (c) => c.fromRoomId !== c.toRoomId && !have.has(`${c.fromRoomId}\u0000${c.toRoomId}`),
  );
  return { cell, roomId, value, lit: value > 0, corridors };
}
