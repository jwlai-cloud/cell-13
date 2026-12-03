import { describe, expect, it } from 'vitest';
import hotelSource from '../../../../../src/ui/hotel/Hotel.ts?raw';
import mainSource from '../../../../../src/main.ts?raw';
import gltfSource from '../../../../../src/ui/hotel/models/gltf.ts?raw';

// The Hotel and main.ts need WebGL and the DOM, so the Model_Library wiring is checked through their
// source, as other Hotel tests do. The loader and placing logic have behaviour tests beside this file.
describe('Model_Library wiring (Mansion 6.1 to 6.3)', () => {
  it('the Hotel has setModels, which stores the library and places everything from it (Mansion 6.3)', () => {
    expect(hotelSource).toContain('setModels(library: ModelLibrary): void');
    expect(hotelSource).toMatch(/setModels\(library: ModelLibrary\): void \{\s*models = library;/);
    expect(hotelSource).toContain('for (const part of slotParts.values()) part.furnish(library);');
    expect(hotelSource).toContain('placeDressing?.();');
    expect(hotelSource).toContain('get models(): ModelLibrary | null');
  });

  it('main.ts starts loading at page load from the Vite base and hands the library to the Hotel', () => {
    const start = mainSource.indexOf('loadModelLibrary(');
    expect(start).toBeGreaterThan(-1);
    // Loading starts before the Layout, the Ledger or the Hotel are built.
    expect(start).toBeLessThan(mainSource.indexOf('createLayout(app)'));
    expect(mainSource).toContain('`${import.meta.env.BASE_URL}${MODEL_BASE}`');
    expect(mainSource).toContain('createGltfLoad()');
    expect(mainSource).toContain('modelsReady.then((library) => hotel.setModels(library))');
  });

  it('main.ts drives the Title_Card loading line before it shows the card', () => {
    const setLoading = mainSource.indexOf('titleCard.setLoading(modelProgress.done, modelProgress.total)');
    expect(setLoading).toBeGreaterThan(-1);
    expect(setLoading).toBeLessThan(mainSource.indexOf('titleCard.show()'));
    expect(mainSource).toContain('onModelProgress = (done, total) => titleCard.setLoading(done, total)');
  });

  it('loads glTF with GLTFLoader from three/examples/jsm and nothing else', () => {
    expect(gltfSource).toContain("from 'three/examples/jsm/loaders/GLTFLoader.js'");
    expect(gltfSource).toContain('gltf.scene');
  });
});
