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
