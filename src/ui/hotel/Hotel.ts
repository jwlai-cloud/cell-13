// Hotel root (design Component 13). Owns the Three.js scene, the fixed camera, the post-processing
// chain and the render loop. It reads only SceneState plus static Level geometry, never cell text and
// never the Evaluator. Room, Guest, Corridor, Sign and Lightning parts plug in here in later tasks.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { SceneState } from '../../scene/deriveSceneState';
import { CAMERA_DISTANCE, CAMERA_ELEVATION_DEG, CAMERA_FOV_DEG, PALETTE } from './palette';
import { VignetteGrainShader } from './vignetteGrain';

export type Hotel = {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  /** Receive a new SceneState. Parts diff against it as they are added. */
  update(state: SceneState): void;
  setReducedMotion(on: boolean): void;
  resize(width: number, height: number): void;
  dispose(): void;
};

/** Camera position for a fixed downward angle, looking at `target`. */
export function cameraPositionFor(
  target: THREE.Vector3,
  elevationDeg: number = CAMERA_ELEVATION_DEG,
  distance: number = CAMERA_DISTANCE,
): THREE.Vector3 {
  const el = (elevationDeg * Math.PI) / 180;
  return new THREE.Vector3(
    target.x,
    target.y + Math.sin(el) * distance,
    target.z + Math.cos(el) * distance,
  );
}

export function createHotel(container: HTMLElement, width: number, height: number): Hotel {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.midnightBlue);
  scene.fog = new THREE.FogExp2(PALETTE.midnightBlue, 0.025);

  const target = new THREE.Vector3(2, 2, 0);
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, width / height, 0.1, 200);
  camera.position.copy(cameraPositionFor(target));
  camera.lookAt(target);

  // Cold, dim base light so unlit Rooms stay near-black. Only the moon light casts shadows.
  const ambient = new THREE.AmbientLight(0x2a3a55, 0.35);
  scene.add(ambient);
  const moon = new THREE.DirectionalLight(0x6f8fc0, 0.5);
  moon.position.set(-6, 14, 10);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  scene.add(moon);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 40),
    new THREE.MeshStandardMaterial({ color: 0x0a1018, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const composer = new EffectComposer(renderer);
  composer.setSize(width, height);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.7, 0.6, 0.85);
  composer.addPass(bloom);
  const grain = new ShaderPass(VignetteGrainShader);
  composer.addPass(grain);
  composer.addPass(new OutputPass());

  let reducedMotion = false;
  let running = true;
  let frame = 0;
  const clock = new THREE.Clock();

  const loop = (): void => {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    const dt = clock.getDelta();
    // Static noise frame under reduced motion: `time` stays fixed.
    if (!reducedMotion) {
      grain.uniforms['time']!.value = ((grain.uniforms['time']!.value as number) + dt) % 1000;
    }
    composer.render(dt);
  };
  frame = requestAnimationFrame(loop);

  return {
    scene,
    camera,
    update(_state: SceneState): void {
      // Parts (room, guest, corridor, sign, lightning) subscribe here in tasks 5.3 onwards.
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
    },
    resize(w: number, h: number): void {
      renderer.setSize(w, h);
      composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    dispose(): void {
      running = false;
      cancelAnimationFrame(frame);
      composer.dispose();
      ground.geometry.dispose();
      (ground.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
