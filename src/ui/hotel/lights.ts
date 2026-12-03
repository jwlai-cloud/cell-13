// Light plan for the Mansion (Mansion design H). Pure: no scene, no renderer. The Hotel creates every point
// light on `loadLevel` from this plan and afterwards only changes intensities, so the light count (and the
// compiled shaders) never change while a Level is played.

/** At most this many point lights in the scene: one per Room in a 3 by 3 Level and three Lantern lights. */
export const MAX_POINT_LIGHTS = 12;
/** Lantern lights: two by the entrance steps and one on the Side_Tower. */
export const LANTERN_LIGHT_COUNT = 3;
export const LANTERN_LIGHT_INTENSITY = 3;
export const LANTERN_LIGHT_DISTANCE = 6;
/** Rooms get their own point light only while the Grid has at most this many Slots (not the Sandbox). */
export const MAX_SLOTS_WITH_ROOM_LIGHTS = 9;

/** Ambient hemisphere: a soft navy-blue sky light over a wine-red ground bounce (lightened so unlit rooms read). */
export const HEMI_SKY = 0x8a9cd6;
export const HEMI_GROUND = 0x7a3a4a;
export const HEMI_INTENSITY = 1.7;
/** The moon light: cool white, the one shadow caster. */
export const MOON_LIGHT_COLOR = 0xdfe8ff;
export const MOON_LIGHT_INTENSITY = 0.9;
/** Moon_Rim_Light: rim blue from behind and above, no shadow. */
export const RIM_LIGHT_INTENSITY = 1.1;

export type PointLightPlan = { roomLights: boolean; roomLightCount: number; lanternLights: number; total: number };

/** Which point lights a Level gets: one per Room while the Grid has at most nine Slots, plus three Lanterns. */
export function pointLightPlan(grid: { columns: number; rows: number }, roomCount: number): PointLightPlan {
  const slots = Math.max(1, grid.columns) * Math.max(1, grid.rows);
  const roomLights = slots <= MAX_SLOTS_WITH_ROOM_LIGHTS;
  const roomLightCount = roomLights ? Math.min(roomCount, MAX_SLOTS_WITH_ROOM_LIGHTS) : 0;
  return { roomLights, roomLightCount, lanternLights: LANTERN_LIGHT_COUNT, total: roomLightCount + LANTERN_LIGHT_COUNT };
}
