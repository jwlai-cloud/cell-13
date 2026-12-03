// The GLTFLoader load function for the Model_Library (Mansion design, Component F). GLTFLoader comes from
// three/examples/jsm, part of the installed `three` package, so no dependency is added. The loader is the
// only part that touches the network; tests pass a fake LoadFn to loadModelLibrary instead.
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { LoadFn } from './library';

/** A LoadFn that loads a `.gltf` (with its `.bin` and texture beside it) and resolves with `gltf.scene`. */
export function createGltfLoad(): LoadFn {
  const loader = new GLTFLoader();
  return (url) => loader.loadAsync(url).then((gltf) => gltf.scene);
}
