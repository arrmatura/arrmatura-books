# arrmatura-books gotchas

timestamp: 2026-12-19

The lessons for work on the `arrmatura-books` lib: its templates, render checks and book build, one per table row, with the columns and counting rules of `~/Projects/.claude/rules/rsi/gotchas.md`. The rows moved here from the workspace gotchas on 2026-12-19 and keep their `L` ids.

## Lessons

| Id | Trigger | Rule | Why | Hits | LastHit |
| --- | --- | --- | --- | --- | --- |
| L42 | Browser check at mobile width | re-open the sidebar after | `App.xml` persists `@localStorage.collapsed = true` into the user's tab. | 0 | 2026-12-03 |
| L43 | Edited `libs/arrmatura-books/cml/*.xml` | reload without cache | hot reload keeps the old template; `504 (Offline)` means a service-worker bundle. | 0 | 2026-12-03 |
| L44 | Page hangs while `curl` answers fast | test the component headless (`cml/test/render.ts`) before blaming the code | the dev server is rebuilding. | 0 | 2026-12-03 |
| L45 | Mermaid diagram | no node id `end`, `LR` or `TD`; quote a label with parentheses | the diagram fails to render. | 0 | 2026-12-03 |
| L206 | A glyph drops from a book PDF (`Missing character: There is no ⨉` in the `npm run book` log) | add it to `PDF_FALLBACKS` in `arrmatura-books/book/build.ts`, under the first font there that has it (`fc-query --format '%{charset}' $(kpsewhich <font file>)`), or a new TeX Live font when none does; never change `PDF_MONO_FONT` | I offered a mono font with `⨉` as a next step; no installed mono font had it, and the build already set missing symbols in DejaVu Sans, which lacked `⨉` and `𝟙`: STIX Two Math became a second fallback, and 29 dropped glyphs went to 0 | 1 | 2026-12-17 |
| L208 | Changing a class in an `arrmatura-books` template (a size, `text-xl` → `text-lg md:text-xl`) | first `rg -n '\.<class>' ~/Projects/books/*/index.css ~/Projects/sites/*/index.css`: a book's CSS may select the element by it; repoint such a selector to a stable hook (`#docHeader span`) in the same turn | almaat and gumanitarium set the header title in their display face through `.h-screen > header .text-xl`; my phone-title fix made it `text-lg` there, and the title fell back to the sans face until a Chromium check | 0 | 2026-12-17 |
