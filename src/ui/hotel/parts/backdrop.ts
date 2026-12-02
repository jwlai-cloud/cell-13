// Backdrop part. The night behind the Hotel: a sky gradient, a large pale moon (bright enough for the
// bloom pass), two rows of far silhouettes (crooked roofs and bare trees as flat dark planes), the
// ground, and drifting ground fog. Static scenery: it reads no Cell text and no SceneState.
import * as THREE from 'three';
import {
  makeFogTexture,
  makeGlowTexture,
  makeMoonTexture,
  makeSkyTexture,
  makeSkylineTexture,
} from '../textures';

export type BackdropPart = {
  /** Drift the fog. `timeSec` is wall-clock seconds. Holds still under reduced motion. */
  tick(timeSec: number): void;
  setReducedMotion(on: boolean): void;
  /** Brighten the sky for a Lightning flash. 0 is normal, 1 is full flash. */
  setFlash(k: number): void;
  dispose(): void;
};

/** Z of the line where the ground ends and the sky and silhouettes stand. */
export const HORIZON_Z = -7;

export function createBackdropPart(scene: THREE.Object3D): BackdropPart {
  const group = new THREE.Group();
  group.name = 'backdrop';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const addPlane = (
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
  ): THREE.Mesh => {
    const g = new THREE.PlaneGeometry(w, h);
    geometries.push(g);
    materials.push(mat);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };

  // Ground: a dark plane that ends at the horizon line.
  const ground = addPlane(
    90,
    40,
    0,
    0,
    HORIZON_Z + 20,
    new THREE.MeshStandardMaterial({ color: 0x0a1018, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;

  // Sky.
  const skyTex = makeSkyTexture();
  textures.push(skyTex);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, fog: false });
  addPlane(140, 70, 0, 28, HORIZON_Z - 3, skyMat);

  // Moon: an HDR-bright disc so bloom blooms it.
  const moonTex = makeMoonTexture();
  textures.push(moonTex);
  const moonMat = new THREE.MeshBasicMaterial({
    map: moonTex,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  moonMat.color.setRGB(1.2, 1.2, 1.35);
  const moon = addPlane(3.4, 3.4, -5.2, 3.6, HORIZON_Z - 2.5, moonMat);
  moon.renderOrder = 1;

  // Two rows of silhouettes: far (lighter, blue) then near (darker).
  for (const layer of [0, 1] as const) {
    const tex = makeSkylineTexture(layer);
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    textures.push(tex);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
    // 3 texture repeats over 120 units keep houses and trees at roughly Hotel scale.
    const plane = addPlane(120, 8, layer === 0 ? 4 : -3, 3.6 - layer * 0.6, HORIZON_Z - 2 + layer * 1.2, mat);
    plane.renderOrder = 2 + layer;
  }

  // Ground fog: wide soft bands. One behind the Hotel, one in front, drifting slowly.
  const fogTex = makeFogTexture();
  const glowTex = makeGlowTexture();
  textures.push(fogTex, glowTex);
  const fogs: { mesh: THREE.Mesh; baseX: number; speed: number; phase: number }[] = [];
  const fogSpec: Array<[number, number, number, number, number, number]> = [
    // width, height, x, y, z, opacity
    [60, 4.5, 0, 1.0, HORIZON_Z + 0.8, 0.55],
    [40, 3.2, -2, 0.7, -3, 0.4],
    [34, 2.4, 3, 0.55, 3.6, 0.32],
    [30, 1.8, -4, 0.4, 6, 0.28],
  ];
  fogSpec.forEach(([w, h, x, y, z, o], i) => {
    const mat = new THREE.MeshBasicMaterial({
      map: fogTex,
      color: 0x9fb4d4,
      transparent: true,
      opacity: o,
      depthWrite: false,
      fog: false,
    });
    const mesh = addPlane(w, h, x, y, z, mat);
    mesh.renderOrder = 4 + i;
    fogs.push({ mesh, baseX: x, speed: 0.05 + i * 0.03, phase: i * 1.7 });
  });

  scene.add(group);

  let reducedMotion = false;
  return {
    tick(timeSec: number): void {
      if (reducedMotion) return;
      for (const f of fogs) f.mesh.position.x = f.baseX + Math.sin(timeSec * f.speed + f.phase) * 2.2;
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      if (on) for (const f of fogs) f.mesh.position.x = f.baseX;
    },
    setFlash(k: number): void {
      skyMat.color.setScalar(1 + 1.6 * k);
    },
    dispose(): void {
      scene.remove(group);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
