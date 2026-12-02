# Asset provenance

Licence and source of every font and third-party asset shipped with Cell 13. Fonts are self-hosted `.woff2` files under `public/fonts/` under the SIL Open Font License. Nothing is loaded from a CDN or external URL. Sound is procedural WebAudio and uses no audio files.

| Asset | File path | Type | Author | Licence | Source URL | Date added |
| ----- | --------- | ---- | ------ | ------- | ---------- | ---------- |
| JetBrains Mono Regular (latin, 400) | `public/fonts/jetbrains-mono-latin-400.woff2` | Font | The JetBrains Mono Project Authors | SIL OFL 1.1 | https://github.com/JetBrains/JetBrainsMono (woff2 via https://cdn.jsdelivr.net/fontsource/fonts/jetbrains-mono@latest/latin-400-normal.woff2) | 2026-12-02 |
| IM Fell English Regular (latin, 400) | `public/fonts/im-fell-english-latin-400.woff2` | Font | Igino Marini | SIL OFL 1.1 | https://iginomarini.com/fell/ (woff2 via https://cdn.jsdelivr.net/fontsource/fonts/im-fell-english@latest/latin-400-normal.woff2) | 2026-12-02 |
| Caveat Regular (latin, 400) | `public/fonts/caveat-latin-400.woff2` | Font | The Caveat Project Authors (Impallari Type) | SIL OFL 1.1 | https://github.com/googlefonts/caveat (woff2 via https://cdn.jsdelivr.net/fontsource/fonts/caveat@latest/latin-400-normal.woff2) | 2026-12-02 |

The files were downloaded once at development time and committed. The game never requests them from any host other than its own. No new npm dependency was added.

Concept art in `docs/reference/` is mood reference only. It is never shipped or traced, so it is not listed above.
