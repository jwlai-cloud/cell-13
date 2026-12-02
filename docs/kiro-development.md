# Kiro development log

A dated, truthful record of the prompts, decisions, bugs and surprises in building Cell 13 with Kiro. Entries record only things that happened. Dates are local time (AWST).

## 2026-12-01: Spec 1 (living-cells), tasks 1.1 to 1.5

Work driven from the `living-cells` spec in `.kiro/specs/living-cells/`, with the handovers in `handovers/` as source material.

- Task commits, in order: `4e5338d` MIT licence; `94728d0` README (pitch, run and play steps, formula features, level format, disclosure); `267eb7d` `.gitignore` for `node_modules`, `dist` and `.env`; `9484ebd` Vite, TypeScript, Vitest, fast-check and Three.js scaffold; `f0417a3` steering docs (product, tech, structure, visual-design, auditor-voice).
- Decision: the stack is limited to Vite, TypeScript, Three.js, Vitest and fast-check. Any other dependency needs the user's approval first (recorded in the `tech` steering doc).

## 2026-12-02: Spec 1, tasks 1.6 to 1.8

### Task 1.6: chrome-devtools MCP as Browser_Checker (commit `c1914bb`)

- Task 1.6 had three earlier execution attempts, recorded in earlier sessions, that did not complete. This session finished it.
- `.kiro/settings/mcp.json` already existed, uncommitted, from one of those earlier attempts. It was reused rather than rewritten.
- The config runs `npx -y chrome-devtools-mcp@latest --viewport 1280x720 --isolated --no-usage-statistics --no-performance-crux`. It holds no secrets and adds nothing to `package.json`.
- Surprise: Kiro's safety check blocked running the unpinned `npx -y chrome-devtools-mcp@latest --help`. The locally cached copy (1.14.0) printed its help instead.
- Verification: the MCP `list_pages` tool returned `1: about:blank`, so the server starts.
- Surprise: an attempt to pin the server to `@1.14.0` was blocked by a permission rule on writes to `.kiro/settings/`. The config stays on `@latest`. Pinning is still open.

### Task 1.7: hooks (commit `6f86789`)

- Prompt/research: looked up the hook file format on kiro.dev. Kiro IDE 1.0 reads `.kiro/hooks/*.json` with `"version": "v1"` and ignores legacy `.kiro.hook` files.
- `evaluator-property-tests.json`: on save of `src/evaluator/*.ts`, runs `npx vitest --run tests/property`. Decision: run the whole folder so a renamed property file cannot silently drop out of the hook.
- `stored-solution-check.json`: on save of `levels/*.json`, runs `npx vitest --run tests/property/stored-solution-solves-level`. Decision: use a substring filter because task 3.16 names the file `.test.ts` while the `structure` steering doc uses `.property.test.ts`. The filter matches either name. The naming mismatch itself is not yet resolved.
- Both hook commands currently exit 1 with "No test files found". This is expected until section 3 adds the property tests.
- Surprise: in that session `execute_bash` hung whenever git or vitest wrote directly to the tool output. Workaround: redirect output to a file, run in the background and read the file.

### Orchestration

- Surprise: the orchestrator stalled once after queuing tasks and did no work until the user asked whether anything was happening.

### Task 1.8: Dev_Log and asset provenance

- Created this file and `docs/asset-provenance.md`. Provenance rows for fonts are added at task 5.1.
- `docs/` already held `docs/reference/cell-13.png` (untracked concept art, mood only). It was left untouched and not committed with this task.
- Surprise: the hang from task 1.7 recurred. A command that wrote `date`, `git log` and `git status` to a file hit the 120-second tool timeout, but the file was complete and was read directly.

### Tasks 2.1 and 2.2: public repository

- Task 2.1: the GitHub CLI reported the logged-in account as `jwlai-cloud`. The user explicitly approved creating a public repository under that account and pushing to it.
- Pre-push checks: `git ls-files` listed 24 files. None is a `.env`, token or key file, and a grep of tracked content for key and token patterns found only prose mentions in docs. `.gitignore` holds only `node_modules`, `dist` and `.env`, so `.kiro` is tracked (hooks, MCP settings and steering docs).
- `gh api repos/jwlai-cloud/cell-13` returned 404 first, so the name was free. Then `gh repo create jwlai-cloud/cell-13 --public --source=. --remote=origin --push` created https://github.com/jwlai-cloud/cell-13 and pushed `main` (head `4404cc0`) as a new branch. No force push.
- Licence: GitHub's API reports `license.spdx_id` as `MIT` right after the push, so the About section shows the MIT licence.
- Not pushed: untracked `.kiro/settings/permissions.yaml`, `.kiro/specs/`, `docs/reference/` and `handovers/`. They were outside this task's scope and were left uncommitted.
- Surprise: the `execute_bash` hang recurred for `git log`, `git ls-files` and `gh repo view`, and once even for `date`. The same workaround (background process, output to a file) worked each time.

### Task 2.3: GitHub Pages workflow and live URL

- Added `.github/workflows/deploy.yml` (commit `a9554c0`). It runs on push to `main` and on `workflow_dispatch`, with `contents: read`, `pages: write` and `id-token: write`. The `build` job runs `npm ci`, then `npm test`, then `npm run build` (`tsc --noEmit && vite build`, base `/cell-13/`), then `actions/configure-pages@v5` and `actions/upload-pages-artifact@v3` with path `dist`. The `deploy` job needs `build` and runs `actions/deploy-pages@v4`. A failing `npm test` stops the `build` job, so `deploy` never runs.
- Decision: Node 22 on the runner, matching the local `v22.22.3`.
- Before pushing, `npm test` (2 tests) and `npm run build` passed locally.
- Pages was enabled from the CLI with `gh api -X POST repos/jwlai-cloud/cell-13/pages -f build_type=workflow`. It returned `build_type: workflow` and `html_url: https://jwlai-cloud.github.io/cell-13/`. No manual step in the GitHub UI was needed.
- Workflow run `46795347313` on `a9554c0`: `build` success, `deploy` success.
- Check: `curl` of https://jwlai-cloud.github.io/cell-13/ returned HTTP 200 with the built `index.html`, and its script `/cell-13/assets/index-DJKJnuYi.js` returned HTTP 200, so the base path is right. The page is still the scaffold; the Game itself comes in later tasks.
- README's "Play online" placeholder now holds the live URL.
- Surprise: the `execute_bash` hang recurred for most commands. Also, an inline chain of `curl`, `grep` and `gh` commands inside a backgrounded subshell was mangled by the shell (arguments ran as hostnames). Putting the commands in a small script file and running it with `bash` worked.

### Task 3.1: shared types and tokenizer

- Added `src/evaluator/types.ts` (`CellAddress`, `GridShape`, `Diagnostic`, `Expr`, `Evaluation_Result`, as in design Components 1 to 5) and `src/evaluator/tokenizer.ts` (`tokenize`).
- Decision: `tokenize` emits `number` for a digit run, `equals` for `=`, `identifier` for letters followed by optional digits, and groups each run of other characters (including spaces, `-` and `.`) into one `invalid` token. It always ends with `eof`. Rejecting `-1`, `1.5` and `1000` is left to the parser in task 3.2. The tokenizer only splits text.
- Decision: input is sliced to 64 characters inside `tokenize`, and non-string input is treated as empty, so it never throws.
- Added `tests/unit/evaluator/tokenizer.test.ts` (7 tests: empty string, digit runs, `=` prefix, letters, mixed garbage, 64-character slice, non-string input). `npm test`: 9 tests passed. `tsc --noEmit` passed.
- Bug caught: the first version indexed the string with `source[i]`. Vitest passed, but `tsc --noEmit` failed, because strict settings type an index read as `string | undefined`. Switched to `source.charAt(i)`. Vitest does not type-check, so `tsc` only catches this in the CI build step.
- Check: a grep of `src/evaluator/` for `eval(`, `Function(`, `import(`, `three`, `window.` and `document.` found nothing.
- Surprise: the `execute_bash` hang recurred, including for a plain `grep` and a `sed`. Running a script under `/tmp` in the background with output to a file worked again.
### Task 3.2: parser and Pretty_Printer (2026-12-02)
- Added `src/evaluator/parser.ts` (`parse`, `ParseOutcome`) and `src/evaluator/printer.ts` (`print`). Grammar: empty text, a literal of one to three digits with value 0 to 999, or `=` followed by one identifier that is an in-grid address.
- Decision: the Cell address for diagnostics is an optional third parameter, `parse(text, grid, address = '')`. The design signature `parse(text, grid)` still compiles, and the Evaluator (task 3.4) will pass the Cell's address so every diagnostic names its Cell. Without it the diagnostic's `address` is `''`. The reason text names the problem and quotes the Cell text.
- Decision: `=Z9`, `=G1` and `=A7` on a 6x6 Grid get `kind: 'range'` ("outside the Grid"). `-1` (negative), `1.5` (decimal), `1000` (above 999) and other malformed text such as `=`, `=5`, `=A`, `=A0`, ` 1` and `=A1+B1` get `kind: 'parse'`. Lower-case references like `=b3` are accepted and normalised to `B3`, so they round-trip as `=B3`. Leading-zero literals such as `007` are accepted as 7 because they are three digits. A row starting with 0 (`=A01`) is rejected.
- Decision: the body of `parse` is wrapped in a defensive `try/catch` that returns a parse diagnostic, so `parse` cannot throw even on unexpected input.
- Added `tests/unit/evaluator/parser.test.ts` (11 tests) and `tests/unit/evaluator/printer.test.ts` (3 tests). `npm test`: 23 tests in 4 files passed. `npx tsc --noEmit` passed.
- Check: a search of `src/evaluator/` for `eval(`, `Function(`, `import(`, `three`, `window.`, `document.` and `localStorage` found nothing.
- Surprise: the `execute_bash` hang recurred on a plain chained `cat`/`ls`/`git status`. The `/tmp` background-script workaround worked again.
### Task 3.3: Property 2, parser never throws (2026-12-02)
- Added `tests/property/parser-never-throws.property.test.ts`, tagged Property 2, Validates Requirements 9.10 and 17.2. It runs 500 cases (the minimum is 100).
- Inputs: text from three arbitraries mixed with `fc.oneof`: any code point including lone surrogates (cut to 64 UTF-16 characters), an ASCII-heavy alphabet of grammar characters (`=`, digits, `A` to `H`, `Z`, lower case, `-`, `.`, `+`, spaces, brackets, `#`, `!`, `$`, `:`) so many cases come close to valid input, and printable ASCII. Grid shapes are random from 1x1 to 6x6. The Cell address is `''` or a random `A1` to `F6`.
- Checks: `parse` does not throw; the outcome has exactly `ok` and `expr`, or exactly `ok` and `diagnostic`; a literal is an integer 0 to 999; a reference is a single letter plus a row with no leading zero, inside the given Grid; a diagnostic copies the passed address, has kind `parse` or `range` (never `cycle`), and a non-empty reason.
- Decision: the test also fails if the reason is the defensive `catch` fallback text. Without that check, the `try/catch` added in task 3.2 would make "never throws" pass even if the parser body threw.
- Result: passed on the first run, no counterexample, so no regression case and no parser change. `npm test`: 24 tests in 5 files passed. `npx tsc --noEmit` passed.
- Surprise: the `execute_bash` hang recurred on a plain `grep` chain and on `sleep 5; cat`. The `/tmp` background-script workaround worked again.
- Not pushed: pushing waits for the user's approval.
### Task 3.4: Property 3, parse-print round trip (2026-12-02)
- Added `tests/property/parse-print-roundtrip.property.test.ts`, tagged Property 3, Validates Requirements 9.9 and 17.2. Two properties, 500 runs each (the minimum is 100).
- Inputs: a random Grid from 1x1 to 6x6, then a valid text for that Grid: empty, an integer 0 to 999 written with up to three digits (so `007` and `07` appear), or an in-bounds reference with the column letter in upper or lower case (`=b2`). Each generated text carries its canonical form (`''`, `7`, `=B2`).
- Checks: parse, print, parse gives an Expr equal to the first parse, and the printed text equals the canonical form. Separately, `print(parse(canonical)) === canonical`.
- Decision: leading-zero rows such as `=A07` are not generated, because the parser rejects them by design (task 3.2), so they are not valid texts.
- Result: passed on the first run, no counterexample, so no regression case and no source change. `npm test`: 26 tests in 6 files passed. `npx tsc --noEmit` passed.
- Surprise: the `execute_bash` hang recurred on a plain `ls`/`git log` chain. The `/tmp` background-script workaround worked again.
- Not pushed: pushing waits for the user's approval.
### Task 3.5: dependency graph and Evaluator (2026-12-02)
- Added `src/evaluator/graph.ts` (`buildGraph`, `analyseGraph`, `DependencyGraph`) and `src/evaluator/evaluate.ts` (`evaluate`).
- `buildGraph` gives a reference one edge and literals and empty Cells none. `analyseGraph` is an iterative three-colour depth-first walk with an explicit stack, no recursion. A back edge to an in-progress Cell marks the stack segment as cycle members. A pass over the finish order then marks every transitive dependant. The finish order is the evaluation order.
- Decision: a Cell with a parse or range diagnostic gets value 0 and no dependencies. Its dependants read that 0 like any value and get no diagnostic of their own. Error propagation (`#REF!` bricking a door) belongs to Spec 2. Documented at the top of `evaluate.ts`.
- Decision: cycle Cells and their dependants each get one `kind: 'cycle'` diagnostic and value 0. The reason says whether the Cell is part of the circular reference or depends on one.
- Decision: Grid sides must be positive integers and are capped at 6, so at most 36 Cells are evaluated. An invalid Grid size gives an empty result. Only exact upper-case in-grid keys of `cellTexts` are read; other keys (`Z9`, `a1`) are ignored and get no entry. Every in-grid Cell has an entry in `values` and `dependencies`, including Cells absent from `cellTexts`.
- Decision: `values`, `dependencies` and `diagnostics` follow Grid reading order (A1, B1, ..., A2, ...), so insertion order of `cellTexts` cannot change the result. Each Cell resolves its direct references once (capped at 36), reading values already computed in dependency order.
- Added `tests/unit/evaluator/graph.test.ts` (6 tests) and `tests/unit/evaluator/evaluate.test.ts` (9 tests): three-reference chain, self-reference, two-Cell cycle, dependant of a cycle, reference to an empty or absent Cell, reference to a literal, parse/range Cells and their dependants, entries for every in-grid Cell, and insertion order. `npm test`: 41 tests in 8 files passed on the first run. `npx tsc --noEmit` passed.
- Check: a grep of `src/evaluator/` for `eval(`, `Function(` and `import(` found nothing.
- Surprise: the first draft computed cycle taint while finishing each node and then re-propagated afterwards. Both passes were not needed, so the in-loop check was removed and only the post-pass kept.
- Surprise: the `execute_bash` hang recurred on `ls`, `grep` and `date`. The `/tmp` background-script workaround worked again.
- Not pushed: pushing waits for the user's approval.
### Task 3.6: Property 1, evaluation terminates (2026-12-02)
- Added `tests/property/evaluate-terminates.property.test.ts`, tagged Property 1, Validates Requirements 10.4 and 17.2. It runs 500 cases (the minimum is 100).
- Inputs: a random Grid from 1x1 to 6x6. Each in-grid Cell is either absent from the map or gets text that is mostly a reference to an in-grid Cell (`=B2`, ` = b2 `), so chains, self-references and cycles are common. The rest are out-of-grid references (`=G7`, `=A0`), two addresses glued together (`=A1B2`), numbers (including negatives, `1.5`, `1e3`, `007`), empty text, any-code-point strings and grammar-character strings, all at most 64 characters. Up to four keys outside the Grid are added to check that they are ignored.
- Checks: `evaluate` does not throw; `values` and `dependencies` have exactly the in-grid addresses in reading order; every value is an integer 0 to 999; every dependencies entry is an array of at most 36 in-grid addresses; every diagnostic has exactly `address`, `kind` and `reason`, names an in-grid Cell, has kind `parse`, `range` or `cycle` and a non-empty reason; at most one diagnostic per Cell, and a Cell with a diagnostic has value 0.
- Result: passed on the first run, no counterexample, so no regression case and no source change. `npm test`: 42 tests in 9 files passed. `npx tsc --noEmit` passed.
- Surprise: the `execute_bash` hang recurred on a plain `ls`/`cat`/`grep` chain. The `/tmp` background-script workaround worked again.
- Not pushed: pushing waits for the user's approval.
### Task 3.7: Property 5, evaluation order independence (2026-12-02)
- Added `tests/property/evaluation-order-independent.property.test.ts`, tagged Property 5, Validates Requirements 10.6 and 17.2. It runs 300 cases (the minimum is 100).
- Inputs: a random Grid from 1x1 to 6x6. Each in-grid Cell is either absent or gets reference-heavy text (mostly `=B2` to an in-grid Cell, so self-references, chains and cycles are common), plus some out-of-grid references, numbers, invalid text and empty text. The entries are inserted into the `cellTexts` Map in address order and in two permutations drawn with `fc.shuffledSubarray` at full length, so no `Math.random` is used.
- Checks: each permuted result equals the address-order result with `toStrictEqual` on `values` and `dependencies` converted to entry arrays and on the `diagnostics` array, so Map entry order, value order and diagnostics order are all compared.
- Result: passed on the first run, no counterexample, so no regression case and no source change. `npm test`: 43 tests in 10 files passed. `npx tsc --noEmit` passed.
- Surprise: the `execute_bash` hang recurred, and `execute_bash` heredocs did not create files. Writing the script with the file tool and running it as a background process worked; reading its output needed the `/private/tmp` path.
- Not pushed: pushing waits for the user's approval.
### Task 3.8: Property 7, cycles are caught (2026-12-02)
- Reviewed the existing `tests/property/cycles-caught.property.test.ts`, tagged Property 7, Validates Requirement 10.5. It runs 300 cases (the minimum is 100).
- Inputs: a random Grid from 1x1 to 6x6. A cycle of 1 to 6 distinct in-grid Cells is built with `fc.shuffledSubarray` (each Cell references the next, the last references the first, so length 1 is a self-reference). Dependant Cells reference a cycle Cell or another dependant. Unrelated Cells hold numbers, invalid text, out-of-grid references, empty text, or references only to other unrelated Cells, so they never reach the cycle. No `Math.random` is used.
- Checks: every cycle Cell and every dependant has exactly one `cycle` diagnostic and value 0; no unrelated Cell has a `cycle` diagnostic. Termination is shown by `evaluate` returning at all.
- Result: passed with no counterexample, so no regression case and no source change. `npm test`: 44 tests in 11 files passed. `npx tsc --noEmit` passed.
- Housekeeping in the same session: deleted the leftover `.tmp-*` files and added `handovers/`, `.kiro/settings/permissions.yaml`, `docs/reference/` and `.tmp-*` to `.gitignore`.
### Task 3.9: Property 8, empty references resolve to zero (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `tests/property/empty-reference-is-zero.property.test.ts`, tagged Property 8, Validates Requirements 9.3 and 10.3. It runs 200 cases (the minimum is 100).
- Inputs: a random Grid from 1x1 to 6x6, shuffled with `fc.shuffledSubarray` (no `Math.random`). A random non-empty subset of Cells is empty, some written as `''` and some absent from the map. Other Cells either reference an empty Cell directly or form one reference chain that ends at an empty Cell.
- Checks: empty and absent Cells have value 0; every referrer and every chain Cell has value 0 and no diagnostic; each direct referrer has `dependencies` equal to its target. A fixed example (`=A1` with A1 absent) is kept as a plain test.
- Result: passed on the first run, no counterexample, so no regression case and no source change. `npm test`: 12 files, 46 tests passed. `npx tsc --noEmit` passed.
### Task 3.10: Property 9, invalid text is diagnosed (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `tests/property/invalid-text-diagnosed.property.test.ts`, tagged Property 9, Validates Requirements 9.4 and 9.5. It runs 300 cases (the minimum is 100).
- Inputs: a random Grid from 1x1 to 6x6 with one Cell holding invalid text and every other Cell a valid literal. The invalid text is a number above 999, a negative, a decimal, malformed text (`=`, `=A0`, `abc`, `=A1+1` and similar) or a reference past the Grid edge. No `Math.random` is used.
- Checks: the Cell has exactly one diagnostic with its own address, a non-empty reason, kind `parse` or `range`, and value 0; no other Cell is blamed. Six fixed examples are kept as regression anchors.
- Surprise: my first out-of-grid generator built `fc.integer({min: 6, max: 5})` for 6-column Grids and threw. Fixed in the test by skipping the past-column case when the Grid is 6 wide. No source change.
- Result: `npm test`: 13 files, 53 tests passed. `npx tsc --noEmit` passed.
### Task 3.11: Level schema and validator (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `src/level/schema.ts` (`LevelSchema` types and the failure shape) and `src/level/validate.ts` (`validateLevel`, plus `loadLevelFromJson` for the load boundary).
- Validation runs top-down (schemaVersion, id, name, grid, initialCells, rooms, guests, objectives, storedSolution, notes) and returns the first failure with an exact path such as `rooms[1].cell`. Objective kinds are `roomLit` and `guestReachesRoom`; traits are `hat`, `suitcase` or `monocle`. A JSON syntax error becomes a failure with an empty path and a "not valid JSON" reason. The module has no `three`, DOM or `window` use, and no randomness.
- Beyond the spec text I also reject duplicate room and guest ids (the README says they are unique) and cell text over 64 characters.
- Added `tests/unit/level/validate.test.ts` (valid fixture, missing and unsupported version, grid bounds, cell outside the grid, duplicate id, unknown room and guest references, bad trait, bad objective kind, top-down order, JSON syntax error).
- Surprise: `noUncheckedIndexedAccess` made `tsc` fail on regex match groups and test array indexing. Fixed with guards in the source and `!` in the test.
- Result: `npm test`: 14 files, 71 tests passed. `npx tsc --noEmit` passed.
### Task 3.12: Property 4, Level round trip (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `tests/property/level-roundtrip.property.test.ts`, tagged Property 4, Validates Requirements 11.6 and 17.2. It runs 300 cases (the minimum is 100), plus one fixed example.
- Inputs: a `LevelSchema` generator with a random Grid from 1x1 to 6x6, `initialCells`, 0 to 6 Rooms on in-grid Cells, Guests placed in existing Rooms with any trait, `roomLit` and `guestReachesRoom` objectives that name existing Rooms and Guests, a stored solution and notes. Strings are any code points. No `Math.random` is used.
- Checks: the generated Level passes `validateLevel`; after `JSON.stringify`, `JSON.parse` and `validateLevel`, the Level is `toStrictEqual` to the original.
- Surprise: the first run failed with a counterexample that looked identical. fast-check 4 records can have a null prototype, which `toStrictEqual` tells apart from `JSON.parse` output. Fixed in the test with `noNullPrototype: true` on every record and dictionary. No source change.
- Result: `npm test`: 15 files, 73 tests passed. `npx tsc --noEmit` passed. Parent section 3 stays open because 3.13 onward are not done.
### Task 3.13: Level 1 and Level 2 JSON files (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `levels/level-1.json` ("Lights On": Room B2, one hat Guest, `roomLit` objective, stored solution `B2 = 5`) and `levels/level-2.json` ("The Corridor": lit lobby A1 = 7, unlit annex B1, suitcase Guest, `roomLit` and `guestReachesRoom` objectives, stored solution `B1 = =A1`). Each has `opening`, `hint` and `solved` notes written in the Night Auditor voice; the opening and hint notes end with the next thing to try.
- Added `tests/unit/level/levels.test.ts`, which loads both files through `loadLevelFromJson` and checks rooms, objectives, stored solution and notes.
- Surprise: my first version read the files with `node:fs`, but the repo has no `@types/node`, so `tsc` failed. Switched to Vite `?raw` imports (covered by the existing `vite/client` types). No dependency added.
- Result: `npm test`: 16 files, 76 tests passed. `npx tsc --noEmit` passed. Parent section 3 stays open because 3.14 onward are not done.
### Task 3.14: Objective checker (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added checkObjectives in src/level/objectives.ts. It takes a Level and an Evaluation_Result and returns each objective with a met flag, plus allMet. roomLit needs the room cell above 0. guestReachesRoom needs a lit source, the source address in dependencies.get(target), and a target value above 0.
- Added tests/unit/level/objectives.test.ts: roomLit, plain number equal to the source does not meet guestReachesRoom, a reference to a lit source does, and an unlit source makes it false again.
- Result: npm test: 17 files, 80 tests passed. npx tsc --noEmit passed. Parent section 3 stays open because 3.15 onward are not done.
### Task 3.15: Property 11, reference versus plain number (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `tests/property/reference-vs-number-lighting.property.test.ts`, tagged Property 11, Validates Requirements 13.8 and 13.9. It runs 200 cases per property against Level 2 loaded through `loadLevelFromJson`, with a source value from 1 to 999.
- Checks: a plain number equal to the lit source value never meets `guestReachesRoom`; a direct reference always does; a plain number gives no dependency on the source while a reference does; a reference to an unlit source does not meet it.
- Result: `npm test`: 18 files, 84 tests passed. `npx tsc --noEmit` passed. Parent section 3 stays open because 3.16 onward are not done.
### Task 3.16: Property 6, Stored_Solution solves each Level (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `tests/property/stored-solution-solves-level.test.ts`, tagged Property 6, Validates Requirements 11.4 and 17.2. It finds every file in `levels/` with `import.meta.glob` (`?raw`, eager), loads each through `loadLevelFromJson`, applies `storedSolution` to `initialCells`, evaluates, and asserts `checkObjectives` reports every objective met.
- Extra checks per Level: the objectives are not all met before the solution is applied, and applying the solution twice still solves it (100 runs through fast-check). The hook from task 1.7 filters on `tests/property/stored-solution-solves-level`, which matches this file name; I ran that exact command and it passed (9 tests).
- Result: `npm test`: 19 files, 93 tests passed. `npx tsc --noEmit` passed. Parent section 3 stays open because 3.17 onward are not done.
### Task 3.17: Scene state derivation (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `src/scene/deriveSceneState.ts`: a pure function returning `rooms[]` (lit, value), `corridors[]`, `guests[]`, `levelComplete` and `easterEggFlickerTick`. Corridors come only from dependency edges between Room-bound Cells (one per room pair, objectives are never read). A Guest stands in its home Room unless a met `guestReachesRoom` objective names it, then in the target Room.
- Added `tests/unit/scene/deriveSceneState.test.ts`: corridor appears with a reference and with objectives removed, a plain number or a reference to a Cell with no Room gives none, Guest moves home to target and back, value 0 is unlit, the Easter egg tick increments only when the egg was just committed.
- Result: `npm test`: 20 files, 100 tests passed. `npx tsc --noEmit` passed. Parent section 3 stays open because 3.18 onward are not done.
### Task 3.18: Property 12, Corridors from dependency edges (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `tests/property/corridor-from-dependency-edge.property.test.ts`, tagged Property 12, Validates Requirements 13.2 and 13.4. It generates a 3x3 grid, a random subset of Room-bound Cells and random Cell text (empty, 0 to 999, or a direct reference to any Cell, cycles included), then runs `evaluate` and `deriveSceneState`.
- Checks: the set of Corridors equals the set of `=X` edges between two Room-bound Cells, computed from the Cell text and not from evaluator output, with no duplicates (300 runs); a plain number never makes a Corridor (100 runs); Corridors are the same with and without objectives (100 runs).
- Result: `npm test`: 21 files, 103 tests passed. `npx tsc --noEmit` passed after adding non-null assertions for `noUncheckedIndexedAccess`. Parent section 3 stays open because 3.19 onward are not done.
### Task 3.19: Pitch mapper (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `src/audio/pitch.ts` (pure, no WebAudio) exporting `PENTATONIC_SEMITONES` (`[0, 3, 5, 7, 10]`), `ROOT_FREQUENCY` (110 Hz, A2) and `valueToFrequency(value, root)`. It computes `step = floor(value*20/1000)`, splits the step into degree and octave, and returns `root * 2^(semitone/12)`. Out-of-range values are clamped to 0 to 999. The spec did not fix a root, so I chose A2 for an A minor scale; the root is an optional argument.
- Added `tests/unit/audio/pitch.test.ts`: value 0 gives the root, 50 is above 0, 999 is the highest step, every value from 0 to 999 is on the scale, the mapping never decreases, and repeat calls match.
- Result: `npm test`: 22 files, 109 tests passed. `npx tsc --noEmit` passed. Parent section 3 stays open because 3.20 onward are not done.
### Task 3.20: Property 10, pitch monotonic and on scale (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `tests/property/pitch-monotonic-on-scale.property.test.ts`, tagged Property 10, Validates Requirement 15.8. It runs 200 cases per property over values 0 to 999 and root frequencies from 20 to 2000 Hz.
- Checks: for v1 <= v2 the frequency never decreases; the semitone offset implied by every frequency is a non-negative integer equal to a `PENTATONIC_SEMITONES` degree plus 12 per octave.
- Result: `npm test`: 23 files, 111 tests passed. `npx tsc --noEmit` passed. Parent section 3 stays open because 3.21 onward are not done.
### Task 3.21: Static tests (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `tests/static/no-dynamic-code.test.ts` (fails on a call `eval(`, `Function(` or `import(` in any file under `src/evaluator/`; comments are stripped and the match needs the name directly followed by `(`, so "evaluate" and "evaluator" pass) and `tests/static/import-boundary.test.ts` (ignores `import type`; fails on value imports of `three`, `src/ui/` or `src/audio/`, and on `window.`, `document.` or `localStorage`, inside `src/evaluator/` and `src/level/`; fails on value imports from `src/evaluator/` or `src/level/` inside `src/ui/hotel/` and `src/ui/ledger/`).
- Decision: the tests read source with Vite's `import.meta.glob(..., { query: '?raw' })` instead of `node:fs`. `@types/node` is not installed and the first version failed `tsc --noEmit` on `node:fs` and `__dirname`; this avoids a new package.
- Proved each assertion can fail: temporarily added files in `src/evaluator/` (`new Function(...)`), `src/level/` (`three` import, `eval(`, `window.`) and `src/ui/ledger/` (value import of the evaluator). Each check failed with the file named. The files were then deleted. The tests also include synthetic-source cases for every rule.
- Note: `src/ui/hotel/` and `src/ui/ledger/` do not exist yet, so those checks pass on an empty set until section 5.
- Result: `npm test`: 25 files, 120 tests passed. `npx tsc --noEmit` passed. Parent section 3 stays open because 3.22 is not done.
### Task 3.22: Evaluator benchmark (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `tests/performance/evaluate.perf.test.ts`, validating Requirement 10.7. It builds a full 6x6 Grid (36 Cells) with a 35-link reference chain, once in reading order (each Cell references the previous) and once reversed (each references the next, the worst order for a naive walk).
- Checks: the result has 36 values, no diagnostics and every value is 42; the first (cold) `evaluate` call takes under 16 ms; the median of 50 further calls takes under 16 ms. It is a plain timed `.test.ts` so `npm test` runs it, since vitest only includes `tests/**/*.test.ts` and a `.bench.ts` file would be skipped.
- Result: `npm test`: 26 files, 122 tests passed. `npx tsc --noEmit` passed. Parent section 3 is now complete and marked done.
### Task 4: Checkpoint, pure logic complete (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. It is a checkpoint, so no source or test files changed. Ran `npm test`, `npx tsc --noEmit` and `npm run build`; all three passed on the first run.
- Result: `npm test`: 26 files, 122 tests passed. No fast-check run failed during section 3 at the checkpoint, so there are no new failing seeds to record as regression cases. No questions for the user.
### Task 5.1: Vendor self-hosted fonts (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. No new npm dependency was needed. Downloaded JetBrains Mono, IM Fell English and Caveat (latin, weight 400, SIL OFL) as `.woff2` into `public/fonts/` with curl, once, from the fontsource files on jsDelivr. Checked each file is a real WOFF2 with `file`.
- Added `src/ui/fonts.css` with one `@font-face` per font (local `/fonts/...` URLs, which Vite prefixes with `/cell-13/`) and imported it in `src/main.ts`. Recorded author, licence, source URL and date for each font in `docs/asset-provenance.md`. Nothing loads from a CDN at runtime.
- Note: only the latin 400 subset of each font is vendored. Caveat and IM Fell English have no other weights needed by the spec so far.
### Task 5.2: Hotel root, fixed camera and post-processing (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `src/ui/hotel/Hotel.ts` (`createHotel(container, width, height)`): `THREE.Scene` with midnight-blue background and exponential fog, one `PerspectiveCamera` fixed 40 degrees above the target (`cameraPositionFor`), no controls, a `requestAnimationFrame` loop, and an `EffectComposer` chain of `RenderPass`, `UnrealBloomPass`, a custom vignette and film-grain `ShaderPass`, and `OutputPass`. One shadow-casting directional light (moon) plus a non-shadow ambient light. `setReducedMotion` freezes the grain `time` uniform so a single static noise frame shows. `update(SceneState)` is a stub; the Room, Guest, Corridor, Sign and Lightning parts attach in tasks 5.3 onwards.
- Added `src/ui/hotel/palette.ts` (palette from `visual-design.md`, camera constants) and `src/ui/hotel/vignetteGrain.ts` (shader). The Hotel imports only `SceneState` as a type, so the import-boundary rule holds.
- Added `tests/unit/ui/hotel/Hotel.test.ts`: camera elevation is 40 degrees, placement is deterministic, palette values match, the shader exposes its uniforms. WebGL rendering is not unit-tested; it is checked by screenshot in task 5.5.
- Result: `npm test`: 27 files, 126 tests passed. `npx tsc --noEmit` and `npm run build` passed. `Hotel.ts` is not imported by `main.ts` yet (wiring is task 7.2), so the build bundle is unchanged. Parent section 5 stays open because 5.3 onward are not done.
### Task 5.3: Room part (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `src/ui/hotel/parts/room.ts` (`createRoomPart(scene, roomId, position, { cellName })`) returning `update`, `tick`, `setReducedMotion`, `position` and `dispose`. The Room is a cutaway box (floor, ceiling, back and side walls, brass edge strips, no front wall) placed by `roomWorldPosition(col, floor)` from `rooms[].position`. The Cell name is painted on the floor through a `CanvasTexture` in JetBrains Mono (redrawn once `document.fonts` has loaded the file); no `TextGeometry`.
- Unlit: near-black cold materials, light intensity 0, window not emissive, label stays pale and readable. Lit: warm amber point light (no shadow) and an emissive window for the bloom pass. Intensity is `0.8 + 5.2 * ln(1+v)/ln(1000)`, so 999 is about 5.3 times value 1. Flicker is a deterministic sum of sines with a per-Room phase (no `Math.random`); reduced motion holds steady light. Fog comes from the scene's `FogExp2`, which the Room materials use.
- The design interface lists three factory arguments; I added an `options.cellName` argument because the part must not read cell text, and the floor label needs the name.
- Not wired into `Hotel.ts` yet: the Hotel has no Level geometry input until the wiring in 7.2 and the harness in 5.5, and the Guest and Eyes (task 5.4) are not part of this task.
- Added `tests/unit/ui/hotel/parts/room.test.ts` (intensity monotonic and 999 at least 3x value 1, placement, only box and plane geometry, no shadow, dark when unlit, flicker and reduced motion, dispose). It uses a fake `document` and canvas, which is a browser API fake only.
- Result: `npm test`: 28 files, 138 tests passed. `npx tsc --noEmit` and `npm run build` passed. Parent section 5 stays open because 5.4 onward are not done.
### Task 5.4: Guest part with Eyes (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `src/ui/hotel/parts/guest.ts` (`createGuestPart(scene, guestId)`) returning `update`, `tick`, `setReducedMotion` and `dispose`. The Guest is a 55% opaque sheet with a round head, two eye dots, a soft cyan point light (no shadow), a deterministic sine bob, and one trait built from plain primitives: hat (brim and crown), suitcase (box and handle) or monocle (ring and chain). No text, texture or brand mark. Reduced motion holds the bob still.
- Room part: added a two-dot Eyes group (cyan, basic material so bloom catches it) shown only while the Room is unlit. It is visible from the first frame, so it is on screen well within 5 seconds. It is hidden when lit and returns when the Room goes dark again. Blink is 0.18 s shut every 3.4 s (`eyeOpenness`, deterministic); reduced motion keeps the eyes open and still.
- Hotel root: added `loadLevel(level)`, which builds Room parts and one Guest part per `guestId` (Room parts never create Guests). `update(SceneState)` now drives them. A Guest is visible only while its Room is lit and stands in the Room named by `SceneState.guests`. `LevelSchema` is a type import, so the import boundary holds. The design interface for `createGuestPart` takes only `scene`; I added `guestId` so each part has a unique scene name and bob phase. The Trail is not part of this task and is not built.
- Added `tests/unit/ui/hotel/parts/guest.test.ts` and widened the room geometry test to allow the eye spheres.
- Result: `npm test`: 29 files, 149 tests passed. `npx tsc --noEmit` and `npm run build` passed. Parent section 5 stays open because 5.5 is not done.
### Task 5.5: Screenshot the first room and compare with visual-design.md (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. `main.ts` is still a placeholder (wiring is 7.2), so I added a small dev harness, `src/state/roomHarness.ts`, loaded by dynamic import only when the URL has `?harness=room` (add `&cell=5` for the lit state). It runs the real pipeline: level JSON, `evaluate`, `checkObjectives`, `deriveSceneState`, `Hotel`. Built with `npm run build`, served with `vite preview` on port 4173, captured with chrome-devtools at 1280 by 720. `docs/reference/cell-13.png` was used for mood only and is not committed.
- Round 0 capture: only the floor name "B2" showed. Mismatches: Room walls invisible against the background (sRGB-dark colours), no Eyes (the ceiling slab hid them from the 40 degree camera), Room tiny (camera 26 units out) and off-centre (camera target fixed at the middle of a larger Hotel).
- Fixes, three re-captures: removed the ceiling slab so the cutaway reads from above; added faint cold emissive to walls and floor and to the brass edges; raised ambient light 0.35 to 0.8; enlarged the Eyes and moved them into view; camera distance 26 to 14; `loadLevel` now aims the fixed camera at the centre of the Room bounds. Dark state now shows a cold blue Room, readable floor name, brass edge and two cyan Eyes. Lit state shows an amber window, warm label and the Guest with its hat, and no Eyes.
- Remaining differences from `visual-design.md`, all belonging to later tasks: no "CELL 13" Sign, Lightning or fog silhouette yet, no blur bands, no Ledger. The concept art's detailed furniture and multi-floor hotel are out of scope for one Room. The chrome-devtools screenshot tool refused to write into the repo (outside its workspace roots), so I took screenshots to its temp folder and copied them into `docs/screenshots/`.
- Result: `npm test`: 29 files, 149 tests passed. `npx tsc --noEmit` and `npm run build` passed. Section 5 is now complete and marked done.
### Task 7.1: Layout root, letterbox and blur bands (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `src/ui/layout/Layout.ts`. `createLayout(parent)` builds a fixed logical 1280 by 720 frame with a Ledger slot (left 384 px, 30%) and a Hotel slot (right 896 px, 70%). The frame is scaled with one uniform `transform: translate(...) scale(...)` and centred; the viewport behind it is solid black, which forms the letterbox bars. The pure `computeFit(width, height)` holds the scale maths and falls back to the logical size for invalid input. Two blur bands (15% of the Hotel height, `backdrop-filter: blur(6px)` with a gradient `mask-image`) sit over the Hotel slot, `aria-hidden`, `pointer-events: none`. No modal or menu.
- The room harness (`?harness=room`) now mounts inside the layout with a placeholder Ledger panel, and the Hotel is built at the logical 896 by 720 size, so the harness no longer needs its own resize handler.
- Browser check (chrome-devtools, `vite preview` on 4173): at 1280 by 720 the Ledger is x 0, width 384, the Hotel x 384, width 896, and the canvas fills the Hotel slot; the blur bands are 108 px tall at the top and bottom of the Hotel. At a 1500 by 806 window the frame scaled to 1432.9 by 806 and centred at x 33.6 with black side bars. Only console error: a 404 for `/favicon.ico` (no favicon exists). No fix rounds were needed. The preview server was stopped afterwards.
- Added `tests/unit/ui/layout.test.ts` for the 30/70 split, letterbox and pillarbox offsets, uniform scale, no overflow and invalid input. The vitest environment has no DOM, so `createLayout` itself is checked in the browser, not in unit tests.
- Result: `npm test`: 30 files, 156 tests passed. `npx tsc --noEmit` and `npm run build` passed. Parent section 7 stays open because 7.2 onward are not done.
### Task 7.2: Game state and evaluation pipeline wiring (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `src/state/gameState.ts`: `createGameState(levelTexts, renderers, options)` loads Level 1 through `loadLevelFromJson` (an invalid Level returns the exact field path instead of throwing), holds `cellTexts`, selection (starts on B2), `levelIndex`, reduced-motion and mute flags. `commit` runs `evaluate`, `checkObjectives` and `deriveSceneState`, then notifies the Ledger, Hotel, Audio and Auditor renderers with a `Snapshot` that carries no raw cell text. Commits and selections outside the grid are ignored.
- `src/main.ts` now wires the real pipeline and no longer has the room harness, so I removed `src/state/roomHarness.ts` and the `?harness=room` branch. The Ledger, Audio, Auditor and Sign are small stand-ins (selection line, opening note, "CELL 13" text over the Hotel) until tasks 7.4, 7.10, 7.9 and 7.11. Level 2 is passed in but progression is task 7.6.
- Added `tests/unit/state/gameState.test.ts` (10 tests, fake renderers). Browser check (chrome-devtools, `vite preview` on 4173, 1280 by 720): B2 selected, opening note showing, Sign visible, dark Room with Eyes. Only console error is the known `/favicon.ico` 404. No fix rounds. Preview server stopped.
- Result: `npm test`: 31 files, 166 tests passed. `npx tsc --noEmit` and `npm run build` passed. Parent section 7 stays open.
### Task 7.3: Debug query entry (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added src/state/debugQuery.ts: pure parseDebugQuery(search) reads level (1 or 2), solved (0 or 1) and flash (0 or 1); anything else falls back to level 1, solved 0, flash 0 without throwing. createGameState gained startLevelIndex and solved options (an out-of-range index falls back to Level 1; solved applies storedSolution before the first render). main.ts passes the parsed query in.
- Surprise: the README listed the debug query before the code existed, but its Debug query section was not actually in the file I edited, so I added it. The Lightning part does not exist yet, so the flash flag is parsed and tested but only forces a flash once that part lands. No browser check was needed for this task.
- Added tests/unit/state/debugQuery.test.ts (valid, missing, invalid values, and the game-state options). Result: npm test, 172 tests passed. npx tsc --noEmit and npm run build passed. Section 7 stays open.
### Task 7.4: Ledger grid, editing and flash (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added src/ui/ledger/cell.ts (DOM-free editing model: click selects, typing enters edit mode, Enter commits once, Escape discards, arrows move within the grid, 64-character cap; plus flashOrder for dependency-order flashes and stampFor for red-ink stamps) and src/ui/ledger/Ledger.ts (HTML grid in the self-hosted fonts, visible selection with an outline and corner mark, changed Cell and its readers flash nearest first, stamps drawn in the Cell and spelled out under the grid, no pop-ups). main.ts now mounts the real Ledger and keeps the Auditor stand-in in its margin.
- Decision: the vitest environment has no DOM and adding jsdom needs the user's approval, so the logic lives in cell.ts and tests/unit/ui/ledger.test.ts (20 tests) drives it directly; Ledger.ts is checked in the browser. Clicking away or blur discards an unfinished edit.
- Browser check (chrome-devtools, vite preview on 4173, 1280 by 720, level=2): typed =A1 in B1 and saw the draft with caret; Enter showed the value 7 beside the formula and lit B1; -4 in C1 showed a REJECTED stamp and the reason line. Only console error is the known favicon 404. No fix rounds. Preview server stopped.
- Result: npm test 33 files, 192 tests passed. npx tsc --noEmit and npm run build passed. Section 7 stays open.
### Task 7.5: Ledger accessibility (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added cellAriaLabel in src/ui/ledger/cell.ts ("B2, empty", "B2, 5", "B2, formula =A1, value 5", plus the stamp label and reason for a diagnostic) and src/ui/ledger/liveRegion.ts (polite, atomic aria-live region, repeat text ignored). Ledger.ts sets the label per Cell, aria-activedescendant and an aria-label on the grid, and a visually hidden Live_Region. When the grid has keyboard focus the selected Cell gains a double inner border and the grid a dotted outer outline, so focus differs from selection by shape, not colour. main.ts sends each Auditor note to the Live_Region; the full Night Auditor (7.9) is still a stand-in.
- Decision: kept tests DOM-free like 7.4. The Live_Region takes the element to drive, so the test uses a plain fake object and no jsdom. Browser check (vite preview on 4173, level=2): B2 label "B2, empty", A1 "A1, 7", aria-activedescendant on B2, Live_Region held the opening note, and -4 in B2 gave a label naming the rejection reason. Favicon 404 only. No fix rounds. Preview server stopped.
- Result: npm test 33 files, 200 tests passed. npx tsc --noEmit and npm run build passed. Section 7 stays open.
### Task 7.6: Level 1 "Lights On" behaviour (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. The Hotel already lit Rooms, showed the Guest and removed the Eyes from `SceneState` (tasks 5 and 7.2), so this task added the missing progression. `createGameState` gained a one-shot `onSolved` hook and `advance()`, which validates the next Level, resets cells to its `initialCells`, selects B2 and shows its opening note. On the last Level `advance()` declines, so Level 2 stays solved and there is no ending. A Level that starts solved (debug entry) does not fire the hook.
- `main.ts` on solve: calls a solved-chord stub (the real chord arrives with the Audio engine, 7.10), calls the new `Hotel.warm()` (a 1.5 s amber pulse on the ambient light, held at a steady level under reduced motion), then advances after 1.8 s with no menu. An invalid next Level shows its red-ink stamp in the margin. The stamp text now comes from the pure `levelStampText`.
- Added 7 tests to `tests/unit/state/gameState.test.ts` (hook fires once, no hook when starting solved, advance resets state, last Level declines, invalid next Level names `rooms[1].cell`, stamp text). No browser check was run for this task; the warm pulse and the timed advance are not yet checked by eye.
- Result: `npm test` 33 files, 207 tests passed. `npx tsc --noEmit` and `npm run build` passed. Section 7 stays open.
### Task 7.7: Corridor part and Level 2 "The Corridor" (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `src/ui/hotel/parts/corridor.ts`: `createCorridorPart(scene, from, to)` returns `grow(reducedMotion)`, `tick(time)` and `dispose()`. It grows along its length over 0.6 s with an ease-out-back overshoot (peak about 1.07) and a deterministic 8-sphere dust puff; under reduced motion it appears at once with no dust. `Hotel.update` now diffs `SceneState.corridors[]` against tracked parts, creating on appear and disposing on disappear.
- Level 2 data already met the start state (lit A1, unlit B1, no Corridor). Added `tests/unit/ui/hotel/parts/corridor.test.ts` (grow curve, grow timing, reduced motion, dispose, and the Level 2 start state, including that a plain number in B1 lights it but grows no Corridor and does not complete the Level).
- Bug caught: `tsc` rejected `DUST_COUNT === 1` because the constant had a literal type; typed it as `number`.
- Browser check (chrome-devtools, vite preview on 4173, level=2): start showed lit A1 with the Guest, dark B1 with Eyes and no passage; typing `=A1` in B1 lit B1 and showed the passage between the Rooms. I did not check the dispose case by eye (the Delete key did not clear the Cell), and the guest walking is task 7.8. Only console error is the known favicon 404. No fix rounds.
- Result: `npm test` 34 files, 215 tests passed. `npx tsc --noEmit` and `npm run build` passed. Section 7 stays open.
### Task 7.9: Night Auditor (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `src/auditor/rules.ts` (global notes as data: Easter egg, invalid input, cycle, generic edit reactions), `src/auditor/selectNote.ts` (pure; rule order Easter egg, invalid input, cycle, then the Level's solved note, then a generic reaction) and `src/auditor/idleTimer.ts` (injected timers, fires once after 20 s). `gameState.commit` now picks the note with `selectNote`, and a new `showHint()` writes the Level hint.
- The Ledger gained `writeNote`: red-ink stroke animation of 1.2 s (under the 1.5 s cap), none under reduced motion; the full text still goes to the Live_Region. `main.ts` resets the idle timer on every commit and Level start. The knocks and creak are a stub (`playKnocksAndCreak`) until the Audio engine (7.10); the hint is written right away after it.
- Added `tests/unit/auditor/selectNote.test.ts` (rule order, every note ends with a next step, the exact 13 text, idle timer). Bug caught: my first idle-timer fake did not clear after firing, so the test failed; the timer was right. No browser check was run for this task, so the stroke animation is not yet checked by eye.
- Result: `npm test` 36 files, 231 tests passed. `npx tsc --noEmit` and `npm run build` passed. Section 7 stays open.
### Task 7.10: Audio engine (2026-12-02, Kiro CLI)
- This task ran in Kiro CLI. Added `src/audio/engine.ts`, the only WebAudio module: `createAudioEngine(createContext)` builds a quiet 55 Hz drone, a thud on each new evaluation result (not on note or selection changes), one triangle hum per lit Room at the `valueToFrequency` pitch (retuned when the value changes, stopped when the Room goes dark), a solved chord, three knocks plus a sawtooth creak, and a master gain for mute. `start()` resumes the context and returns false if the browser blocks it. No audio files.
- `main.ts` wires it: the snapshot feeds `update`, a Mute button (real button, Tab-reachable, aria-pressed) sits in the Ledger, `pointerdown`/`keydown` listeners call `start()` until it reports running, the solved hook plays the chord, and the idle hint plays knocks and creak and writes the hint 2 s later so the sound comes first.
- Added `tests/unit/audio/engine.test.ts` (7 tests, fake `AudioContext` only): drone, hum start/stop and retune, thud rules, mute, resume and retry after a blocked resume, chord and knocks. Deviation from the design sketch: `update` takes `SceneState` plus the result identity, not `Evaluation_Result`, to keep the import boundary. No browser check was run, so the sound itself has not been heard.
- Result: `npm test` 37 files, 238 tests passed. `npx tsc --noEmit` and `npm run build` passed. Section 7 stays open.
