// Model_Manifest (Mansion design, Component F): the fixed table from Model_Role to a vendored CC0 model
// file under public/models/. Pure data, no Three.js. Both packs are by Kay Lousberg (KayKit), CC0 1.0;
// see public/models/CREDITS.md. File names are the real names from the packs' glTF folders.

export type ModelRole =
  | 'bed'
  | 'armchair'
  | 'couch'
  | 'tableLong'
  | 'chair'
  | 'bookshelf'
  | 'books'
  | 'rug'
  | 'pictureFrame'
  | 'lampTable'
  | 'cabinet'
  | 'candleTriple'
  | 'lanternHanging'
  | 'lanternStanding'
  | 'jackOLantern'
  | 'treeDead'
  | 'fence'
  | 'fenceBroken'
  | 'gate'
  | 'grave'
  | 'graveAlt'
  | 'crypt'
  | 'skullCandle';

export type ModelPack = 'furniture' | 'halloween';

/** Which palette tone a model's atlas colours are multiplied toward. `none` keeps the model's own colours. */
export type TintKind = 'wine' | 'woodDark' | 'brass' | 'velvet' | 'stone' | 'iron' | 'none';

export type ModelEntry = {
  readonly role: ModelRole;
  readonly pack: ModelPack;
  /** Path under `MODEL_BASE`, `<pack>/<file>.gltf`. */
  readonly file: string;
  readonly tint: TintKind;
  /** World height the model is scaled to from its bounding box. */
  readonly fitHeight: number;
};

/** Joined with `import.meta.env.BASE_URL` in main.ts (`/cell-13/models/`), never in tests. */
export const MODEL_BASE = 'models/';

/** Hard cap on the vendored files (Requirement 5.4). */
export const MODEL_BUDGET_BYTES = 8 * 1024 * 1024;

/**
 * Multiply colours for each tint. The packs share one gradient atlas each, so the tint multiplies the
 * atlas colour instead of replacing it, which keeps the atlas shading.
 */
export const TINT_COLORS: Readonly<Record<TintKind, number>> = {
  wine: 0xc8707a,
  woodDark: 0x9a7a66,
  brass: 0xf0c878,
  velvet: 0xd0606a,
  stone: 0xb0b8c4,
  iron: 0x7c8590,
  none: 0xffffff,
};

/** Dark teal-blue that a model is pulled toward while its Room is unlit (Requirement 6.6). */
export const MODEL_UNLIT_TONE = 0x2e4a5c;

const furniture = (role: ModelRole, name: string, tint: TintKind, fitHeight: number): ModelEntry => ({
  role,
  pack: 'furniture',
  file: `furniture/${name}.gltf`,
  tint,
  fitHeight,
});
const halloween = (role: ModelRole, name: string, tint: TintKind, fitHeight: number): ModelEntry => ({
  role,
  pack: 'halloween',
  file: `halloween/${name}.gltf`,
  tint,
  fitHeight,
});

export const MODEL_MANIFEST: readonly ModelEntry[] = [
  furniture('bed', 'bed_double_A', 'velvet', 0.4),
  furniture('armchair', 'armchair', 'velvet', 0.6),
  furniture('couch', 'couch_pillows', 'velvet', 0.55),
  furniture('tableLong', 'table_medium_long', 'woodDark', 0.45),
  furniture('chair', 'chair_A_wood', 'woodDark', 0.6),
  furniture('bookshelf', 'shelf_B_large_decorated', 'woodDark', 0.7),
  furniture('books', 'book_set', 'none', 0.2),
  furniture('rug', 'rug_oval_A', 'wine', 0.03),
  furniture('pictureFrame', 'pictureframe_large_A', 'brass', 0.45),
  furniture('lampTable', 'lamp_table', 'brass', 0.4),
  furniture('cabinet', 'cabinet_medium_decorated', 'woodDark', 0.8),
  halloween('candleTriple', 'candle_triple', 'none', 0.3),
  halloween('lanternHanging', 'lantern_hanging', 'iron', 0.6),
  halloween('lanternStanding', 'lantern_standing', 'iron', 0.7),
  halloween('jackOLantern', 'pumpkin_orange_jackolantern', 'none', 0.35),
  halloween('treeDead', 'tree_dead_large', 'woodDark', 4),
  halloween('fence', 'fence', 'iron', 0.9),
  halloween('fenceBroken', 'fence_broken', 'iron', 0.9),
  halloween('gate', 'fence_gate', 'iron', 1.2),
  halloween('grave', 'grave_A', 'stone', 0.8),
  halloween('graveAlt', 'gravestone', 'stone', 0.7),
  halloween('crypt', 'crypt', 'stone', 2.6),
  halloween('skullCandle', 'skull_candle', 'none', 0.3),
];

/** The manifest entry for a role, or undefined if the role is not in the manifest. */
export function manifestEntry(role: ModelRole, manifest: readonly ModelEntry[] = MODEL_MANIFEST): ModelEntry | undefined {
  return manifest.find((e) => e.role === role);
}
