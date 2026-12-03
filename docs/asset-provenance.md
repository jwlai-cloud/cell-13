# Asset provenance

Licence and source of every font and third-party asset shipped with Cell 13. Fonts are self-hosted `.woff2` files under `public/fonts/` under the SIL Open Font License. The only other files the game loads are the CC0 model packs under `public/models/` and the title backdrop `public/concept-art.jpg`. Nothing is loaded from a CDN or external URL. Sound is procedural WebAudio and uses no audio files.

| Asset | File path | Type | Author | Licence | Source URL | Date added |
| ----- | --------- | ---- | ------ | ------- | ---------- | ---------- |
| JetBrains Mono Regular (latin, 400) | `public/fonts/jetbrains-mono-latin-400.woff2` | Font | The JetBrains Mono Project Authors | SIL OFL 1.1 | https://github.com/JetBrains/JetBrainsMono (woff2 via https://cdn.jsdelivr.net/fontsource/fonts/jetbrains-mono@latest/latin-400-normal.woff2) | 2026-12-02 |
| IM Fell English Regular (latin, 400) | `public/fonts/im-fell-english-latin-400.woff2` | Font | Igino Marini | SIL OFL 1.1 | https://iginomarini.com/fell/ (woff2 via https://cdn.jsdelivr.net/fontsource/fonts/im-fell-english@latest/latin-400-normal.woff2) | 2026-12-02 |
| Caveat Regular (latin, 400) | `public/fonts/caveat-latin-400.woff2` | Font | The Caveat Project Authors (Impallari Type) | SIL OFL 1.1 | https://github.com/googlefonts/caveat (woff2 via https://cdn.jsdelivr.net/fontsource/fonts/caveat@latest/latin-400-normal.woff2) | 2026-12-02 |
| KayKit Furniture Bits 1.0 (11 models and the `furniturebits_texture.png` atlas) | `public/models/furniture/` | 3D models (glTF) | Kay Lousberg (KayKit) | CC0 1.0 | https://github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0 | 2026-12-03 |
| KayKit Halloween Bits 1.0 (12 models and the `halloweenbits_texture.png` atlas) | `public/models/halloween/` | 3D models (glTF) | Kay Lousberg (KayKit) | CC0 1.0 | https://github.com/KayKit-Game-Assets/KayKit-Halloween-Bits-1.0 | 2026-12-03 |
| Title backdrop (AI-generated concept art, 1600 px JPEG) | `public/concept-art.jpg` | Image | The author (Junwei Lai), generated with OpenAI image tools | Author's own work, shipped under the repository's MIT licence | Resized from `docs/reference/cell-13.png` with `sips -s format jpeg -s formatOptions 70 --resampleWidth 1600` | 2026-12-03 |

The files were downloaded once at development time and committed. The game never requests them from any host other than its own. No new npm dependency was added.

The model packs were cloned with `git clone --depth 1` into a temporary folder outside the repository, each pack's `LICENSE.txt` was read and says "License: (Creative Commons Zero, CC0)", and only the glTF files the game uses (with their `.bin` and atlas texture) were copied, unchanged. The full file list is in `public/models/CREDITS.md`. Models are loaded with `GLTFLoader` from the installed `three` package.

Concept art in `docs/reference/` is never committed. The one exception the game ships is the title backdrop above: a resized JPEG of the author's AI-generated concept art, shown only behind the Title_Card. Everything else the game shows or plays is generated in code, apart from the credited CC0 models and the OFL fonts.
