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
│   └── specs/                     # living-cells, charm, haunting, mansion, more-rounds
├── public/
│   ├── concept-art.jpg            # title backdrop (author's AI-generated concept art)
│   ├── fonts/                     # self-hosted OFL .woff2 fonts, CREDITS.md, OFL.txt
│   └── models/                    # CC0 KayKit furniture/ and halloween/ glTF files, CREDITS.md
├── docs/
│   ├── kiro-development.md        # dated Dev_Log (truthful)
│   ├── asset-provenance.md        # licence and source of every font and asset
│   └── screenshots/               # Browser_Checker screenshots per spec and pass
├── levels/                        # level-1.json to level-8.json and sandbox.json, with schemaVersion and storedSolution
├── src/
│   ├── main.ts                    # bootstrap and wiring, debug query, WebGL check
│   ├── state/                     # GameState store, flow, guide state, progress, solved flow, debugQuery
│   ├── evaluator/                 # PURE: tokenizer, parser, printer, range, graph, evaluate
│   ├── level/                     # PURE: schema, validate, objectives, goals
│   ├── guide/                     # PURE: draft edits, instruction line, tutorial, failure lines, hints, stars
│   ├── scene/                     # deriveSceneState (sole input to the Hotel), draft preview
│   ├── audio/                     # pitch.ts, score.ts (pure), music.ts, engine.ts (WebAudio)
│   ├── auditor/                   # selectNote, rules and uiCopy (player-facing copy as data), idle timer
│   └── ui/
│       ├── layout/                # 16:9 split and letterbox
│       ├── ledger/                # the reception desk: key rack, formula bar, buttons, goal bar, controls, live region
│       ├── cards/                 # title, level-complete, end and confirm cards, stars, title backdrop
│       ├── guide/                 # tutorial coach mark overlay
│       └── hotel/                 # Hotel.ts composition root, camera, haunt, finale, moments, palette, WebGL probe
│           ├── models/            # model manifest, loader, glTF load, placement
│           └── parts/             # room, guest, corridor, sign, lightning, facade, yard, loop ring, thirteenth room, ...
│               └── shell/         # Mansion shell: tiers, mansard, towers, chimneys, staircase, layout
└── tests/                         # the ONLY test location
    ├── unit/                      # mirrors src/
    ├── property/                  # one file per correctness property
    ├── static/                    # no-dynamic-code, import-boundary, models, concept art
    └── performance/               # evaluator timing
```

## Conventions

- One module per concept. Files are small and named after what they export (`tokenizer.ts` exports `tokenize`).
- Hotel scene parts follow one interface shape: a `createXPart(scene, ...)` factory returning an object with `update(...)` (or `grow`/`tick`) and `dispose()`. New parts plug into `Hotel.ts` the same way.
- Guests are owned by the Hotel root, one Guest part per `guestId`. Room parts never create Guests.
- Player-facing copy lives in data, never in rendering code: Level-specific notes in `levels/*.json` (`notes.opening`, `notes.hint`, `notes.solved`), global notes in `src/auditor/rules.ts`.
- Test files mirror source paths: `src/evaluator/parser.ts` is tested by `tests/unit/evaluator/parser.test.ts`.
- Property test files are named `<property-name>.property.test.ts`.
