---
inclusion: always
---

# Tech

## Stack

- Vite, TypeScript (strict), Three.js, Vitest, fast-check. Nothing else without asking the user first. Type packages and transitive dependencies of these are fine.
- Post-processing uses Three's own `three/examples/jsm/postprocessing` modules (EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass). This adds no dependency.
- Sound is procedural WebAudio only. No audio files.
- Fonts are self-hosted `.woff2` files under `public/fonts/` (SIL OFL), recorded in `docs/asset-provenance.md`. No font or asset is loaded from a CDN or external URL.
- Vite `base` is `/cell-13/` (GitHub Pages project site).
- `npm run dev` serves the Game. `npm test` runs `vitest --run` once and exits non-zero on any failure.

## Formula safety

- Formulas are NEVER evaluated with `eval`, `Function`, `new Function`, `import()`, `setTimeout(string)` or any other dynamic code execution.
- Cell text goes through a hand-written tokenizer and parser into a typed expression tree, then a dependency graph, then a bounded evaluator. `parse` and `evaluate` never throw; failures are returned as diagnostics.
- Evaluation is bounded: at most 36 Cells, at most 64 characters per Cell, at most 36 reference resolutions per Cell. Cycles are detected iteratively and marked with a cycle diagnostic.
- A static test (`tests/static/no-dynamic-code.test.ts`) fails if evaluator source contains a call to `eval(`, `Function(` or `import(`.

## One-way data flow

`Ledger edit -> Evaluator -> Evaluation_Result -> deriveSceneState -> Hotel / Audio_Engine / Night_Auditor / Ledger`

- Rendering reads evaluated state (`Evaluation_Result`, `SceneState`) and NEVER parses or computes formulas.
- The Hotel reads only `SceneState` plus static Level geometry. It never sees raw Cell text.
- Corridors come from dependency edges between Room-bound Cells, not from objectives.

## Import boundary (enforced by `tests/static/import-boundary.test.ts`)

- `src/evaluator/` and `src/level/` are pure: no value import of `three`, `src/ui/` or `src/audio/`, and no reference to `window.`, `document.` or `localStorage`. All inputs arrive as arguments.
- `src/ui/hotel/` and `src/ui/ledger/` make no value import from `src/evaluator/` or `src/level/`. They receive results as function arguments from the pipeline.
- `import type` is allowed across the boundary everywhere, because TypeScript erases it at compile time. Value imports from `src/evaluator/` and `src/level/` are allowed only in `src/evaluator/`, `src/level/`, `src/scene/` and the wiring code (`src/main.ts`, `src/state/`).
- `src/audio/pitch.ts` is pure (no `AudioContext`). Only `src/audio/engine.ts` touches WebAudio.

## Testing

- All tests live under `tests/`, mirroring `src/` by path. Never co-locate test files under `src/`.
  - `tests/unit/` example-based tests.
  - `tests/property/` fast-check property tests, one file per design property, at least 100 runs each, tagged with the property number and the requirements they validate.
  - `tests/static/` source-text checks (no dynamic code, import boundary).
  - `tests/performance/` timed checks (36-Cell Grid evaluates in under 16 ms).
- Unit and property tests are required. Never mark them optional or skip them.
- When a property test fails, keep the failing seed or counterexample as a fixed regression case next to the property test.
- No mocks or fake data to make a test pass. Fakes are only for browser APIs (for example a fake `AudioContext`).

## Determinism

- No `Math.random` in gameplay logic. Guests, traits and routes come from Level JSON. Cosmetic timing (Lightning interval, flicker) may use randomness because it affects no outcome or test.

## Commits

- Commit after each completed task. Never commit `.env`, tokens or keys. Never add `.kiro` to `.gitignore`.
