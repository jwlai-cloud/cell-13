---
inclusion: always
---

# Structure

```text
cell-13/
├── LICENSE, README.md, package.json, tsconfig.json, vite.config.ts, index.html, .gitignore
├── .github/workflows/deploy.yml   # test, build, deploy to GitHub Pages
├── .kiro/
│   ├── settings/mcp.json          # chrome-devtools MCP (Browser_Checker)
│   ├── steering/                  # product, tech, structure (always); visual-design, auditor-voice (fileMatch)
│   ├── hooks/                     # evaluator property tests on save; stored-solution check on level save
│   └── specs/                     # one folder per feature spec
├── public/fonts/                  # self-hosted OFL .woff2 fonts
├── docs/
│   ├── kiro-development.md        # dated Dev_Log (truthful)
│   ├── asset-provenance.md        # licence and source of every font and asset
│   └── reference/                 # concept art, mood only, never shipped or traced
├── levels/                        # level-N.json, plain data with schemaVersion and storedSolution
├── src/
│   ├── main.ts                    # bootstrap and wiring, debug query
│   ├── state/                     # GameState store, debugQuery
│   ├── evaluator/                 # PURE: tokenizer, parser, printer, graph, evaluate
│   ├── level/                     # PURE: schema, validate, objectives
│   ├── scene/                     # deriveSceneState (sole input to the Hotel)
│   ├── audio/                     # pitch.ts (pure), engine.ts (WebAudio)
│   ├── auditor/                   # selectNote.ts, rules.ts (global notes as data)
│   └── ui/
│       ├── layout/                # 16:9 split, letterbox, blur bands
│       ├── ledger/                # HTML ledger, cells, live region
│       └── hotel/                 # Hotel.ts composition root
│           └── parts/             # room, corridor, guest, sign, lightning
└── tests/                         # the ONLY test location
    ├── unit/                      # mirrors src/
    ├── property/                  # one file per correctness property
    ├── static/                    # no-dynamic-code, import-boundary
    └── performance/               # evaluator timing
```

## Conventions

- One module per concept. Files are small and named after what they export (`tokenizer.ts` exports `tokenize`).
- Hotel scene parts follow one interface shape: a `createXPart(scene, ...)` factory returning an object with `update(...)` (or `grow`/`tick`) and `dispose()`. New parts in later specs (bricked door, loop corridor, pit) plug into `Hotel.ts` the same way.
- Guests are owned by the Hotel root, one Guest part per `guestId`. Room parts never create Guests.
- Player-facing copy lives in data, never in rendering code: Level-specific notes in `levels/*.json` (`notes.opening`, `notes.hint`, `notes.solved`), global notes in `src/auditor/rules.ts`.
- Test files mirror source paths: `src/evaluator/parser.ts` is tested by `tests/unit/evaluator/parser.test.ts`.
- Property test files are named `<property-name>.property.test.ts`.
