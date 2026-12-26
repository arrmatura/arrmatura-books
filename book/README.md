# The book builder

`book/build.ts` turns a content repo's markdown into a single document and renders it as
an EPUB and a PDF. It runs on bun with Node built-ins, plus esbuild for the diagram page. pandoc does the
rendering, and xelatex does the PDF. Its tests sit in `book/test/` (`npm run test`).

It runs in the content repo (`../../books/<name>`, or a site such as `../../sites/taalmoed`) as that
repo's `npm run book` (`bun ../../libs/arrmatura-books/book/build.ts`). The working directory is the repo
root, `ROOT`, and the book is built from its working tree, not from a tag.

```sh
npm run book                    # both formats
npm run book -- --pdf           # one format (or --epub)
npm run book -- --markdown      # assemble and verify only, render nothing
```

## Inputs and outputs

All paths are relative to the content repo root.

| What | Where |
| --- | --- |
| The markdown | `docs/` |
| Book name | `package.json` `name`; it names the outputs |
| Title, author, rights | `package.json` `book`: pandoc metadata (`title`, `subtitle`, `language`, `subject`, `identifier`…) over the top-level `author`, `copyright` (as `rights`) and `description`. Written to `build/metadata.json` for `--metadata-file`. No `book.title` → the build fails |
| Cover photograph | `package.json` `book.coverPhoto`, default `cover.png`, PNG only. Missing → no cover, the build continues |
| Cover palette | `package.json` `book.coverColors`: any of `paper`, `ink`, `muted`, `accent` over the kit's |
| Diagram theme | `www/dist/index.css`, the site's compiled stylesheet (`npm run build:css`). Missing → diagrams stay as code, the build continues |
| Content model | `book/content.ts`, optional: see [Content model](#content-model) |
| Outputs | `build/<name>.md`, `.epub`, `.pdf` |
| Caches | `build/metadata.json`, `build/cover/`, `build/epub-default.css`, `build/diagrams/` (content-addressed) |

## Modules

| File | Concern |
| --- | --- |
| `build.ts` | CLI, flags, the `ContentModel` hook, building the book, the pandoc calls (`render`) and `verifyAnchors`, `resolveSite()` |
| `context.ts` | `ROOT`, `BUILD`, `DIAGRAMS`, `SITE_CSS`, the `Site` type, the paths of the kit's own files |
| `index.ts` | the kit's helpers for a content repo's `book/content.ts`: the markdown transforms, `outsideFences`, `slugify`, `relativePosix`, `topHeading`, `duplicateAnchors`, the `Site` and `Document` types |
| `addHeadingIds.ts`, `closeVoidTags.ts`, `normalizeThematicBreaks.ts`, `scopeFootnotes.ts`, `setextToAtx.ts`, `shiftHeadings.ts`, `startOnANewPage.ts`, `topHeading.ts`, `duplicateAnchors.ts`, `outsideFences.ts` | line transforms that skip fenced code, one function per file |
| `fencedLines.ts`, `slugify.ts`, `splitFrontmatter.ts`, `errorMessage.ts` | what the book and the `scripts/` checks share, so they read markdown alike: CommonMark fences, GitHub's anchors, frontmatter, error text |
| `impl/` | one function per file, used only by the book: `assemble` (links, anchors), `collectDocuments` (titles, reading order), `resolveDiagrams` (```` ```svg ```` extraction, the diagram pages, their Chrome runs), `buildCover` and `coverSvg` (the cover and its cache), `screenshot` and `chromeArgs` (headless Chrome), `rasterHash`, `wrap`, `namesMissingFont` |
| `diagram-page.ts` | browser entry, bundled per run: draws one diagram with the markdown kit |
| `table-widths.lua`, `table-rules.lua`, `code-breaks.lua`, `epub.css` | pandoc filters and the EPUB stylesheet |
| `eton.xml`, `highlight.theme` | the Eton syntax for pandoc's highlighter, and the code colours |

`resolveSite()` (in `build.ts`) checks the inputs and returns a `Site` object that carries `name`, `src`
(the repo root), `docs`, `build` and `coverPhoto`, all absolute, and the pandoc `metadata`
object, to whatever needs them.

## Content model

The defaults read a plain docs tree. A repo whose pages need more (app links, app tokens, a part per scope) writes `book/content.ts`, and the builder imports it. Each export it names replaces the kit's; the rest stay the kit's.

| Export | Replaces |
| --- | --- |
| `collectDocuments(site)` | reading `docs/` into documents in reading order |
| `assemble(documents, site)` | turning them into one markdown document |
| `pandocArgs(target)` | nothing: extra arguments after the kit's for `"epub"` or `"pdf"`. A repeated flag (`--toc-depth`, `--split-level`) wins; a `-V header-includes=` adds to the kit's preamble, so a `\definecolor` there overrides the kit's colour |

The module imports the kit's helpers by name, `arrmatura-books/book` (the package's `./book` export): the `node_modules` link resolves to the same `book/index.ts`, so it shares their module instances. taalmoed's is the worked example.

## What it does that pandoc cannot

- **Titles.** A document's title is its frontmatter `title`, else its first level-1
  heading, else its file name: the number prefix dropped, kebab-case turned to words, the
  first letter capital. An `index.md` takes its folder's name. A body with no level-1
  heading is opened with `# <title>` before reading order, ids or links see it.
  Frontmatter is optional; frontmatter with no closing `---` fails. A leading byte-order
  mark and CRLF line endings are normalized first, so they cannot hide the frontmatter.
- **Setext headings.** `Title` over `=====` (or `-----`) is rewritten as `# Title` (or
  `## Title`) before anything else reads the body, since every later step reads ATX
  headings only, and `---` normalizing would turn a `-----` underline into a rule. As in
  pandoc, the text is one line with a blank line before it, outside fenced code.
- **Reading order.** The root `index.md` first, then folders in name order, each led by
  its `index.md`, which keeps its heading level and so reads as the chapter opener. Its
  siblings are demoted one level beneath it. Any other root file closes the book as a
  chapter of its own. A root `CLAUDE.md` or `INDEX.md` is about the repo, not in the book:
  it is left out, and a link to it keeps its words and loses the link. Only `index.md`
  opens a chapter; a `README.md` sorts as an ordinary page.
- **One document, one page.** Every file opens at the top of a page. An `index.md` is a
  `\chapter` and breaks on its own. Its siblings are `\section`, which does not, so the
  assembler puts a raw `\clearpage` block before each. Raw, so every writer but LaTeX drops
  it. The same siblings' opening headings are marked `.document`, which pandoc carries onto
  the `<section>` it wraps, and `epub.css` hangs a `page-break-before` on that for readers
  that paginate. A heading's id is read as far as the first space, because an attribute
  block can hold a class as well as an id.
- **Unique heading ids.** Every heading gets an explicit `{#doc-anchor--section}` id.
  Section names like "Best Practices" repeat across chapters, and a renderer would
  otherwise renumber them silently and send links to the wrong chapter.
- **Link rewriting.** Cross-document links become intra-document anchors. A link with no
  anchor points at the target document's title. A link to any other file in the content
  repo, such as an image, becomes a path relative to the repo root (`src`).
- **Normalizing `---`.** A bare dashed line is ambiguous in pandoc's markdown: YAML
  metadata, a setext underline (already rewritten, see above), or a multiline-table
  delimiter. Read as the last of those, it swallows every following heading into table
  cells, with a zero exit code. The builder emits `***` instead. Then `verifyAnchors` re-renders the assembled file and fails the
  build if any declared heading id or link target did not survive.
- **Diagrams.** A site draws a ```` ```svg ```` fence live, with the markdown kit's
  components (`MDCode.Svg` and the `SVG.*` templates) in its DaisyUI theme. Neither format can
  run that, and xelatex cannot embed SVG, so each fence is rasterized first, in headless
  Chrome, by the kit itself: esbuild bundles `diagram-page.ts`, which launches
  arrmatura-web's platform with the kit's `components`, and one page per diagram loads that
  bundle, the site's `www/dist/index.css` and the fence's source, in the default theme on
  white. Chrome runs each page twice, up to four pages at a time: `--dump-dom` reads back the
  drawn figure's size, which depends on the site's fonts, and `--screenshot` shoots it at that
  size and scale 3. Each PNG is named for a digest of the scale and the source and cached in
  `build/diagrams/`, so an unchanged diagram is never re-rendered. If Chrome or the
  stylesheet is missing, or a fence has errors (the problems `SvgDiagramService` lists),
  that block stays a code block with a warning and the build continues.
- **The cover.** Generated, not drawn: an SVG built from the title, subtitle and author in
  `package.json` `book`, over the cover photograph, which sits flush with the bottom edge at its own aspect
  ratio and fades into the dark page across the top 45% of itself. Headless Chrome
  rasterizes it, cached in `build/cover/` by a digest of the SVG. The SVG carries
  the photograph inline as a data URI, so a replaced photograph re-renders the cover. The
  EPUB takes it as `--epub-cover-image`. The PDF opens on it full-bleed, from
  `\AtBeginDocument`, because pandoc's template puts `\maketitle` ahead of any
  `--include-before-body`. The same preamble empties `\maketitle`, since the cover
  already carries all three lines. Generated so the cover cannot drift from the metadata
  inside the book. No photograph or no Chrome means no cover, and the build continues.
  Chrome is looked for at the macOS path `/Applications/Google Chrome.app`.
- **Closing void tags.** `<br>` becomes `<br/>` outside fenced blocks. EPUB3 is XHTML and
  pandoc passes raw inline HTML through verbatim, so a bare `<br>` reaches the EPUB as a
  mismatched tag, and a conforming reader abandons the rest of that page.

## Paths at render time

Every pandoc call runs with cwd `ROOT`, the content repo, and `--resource-path <ROOT>`.
The assembled markdown names two kinds of image, both relative to `ROOT`: the content
repo's own, and the generated diagrams in `build/diagrams/`. LaTeX's `\includegraphics` of the cover is not
resolved through the resource path. xelatex runs in pandoc's working directory, which is
why the cover path is relative to `ROOT`.

## Image formats in the PDF

Diagrams are PNG at scale 3; the cover is JPEG at scale 2. A diagram is flat line art,
where lossless costs almost nothing. The cover is mostly photograph and barely
compresses, so PNG would multiply its size for no visible gain. xelatex embeds JPEG
without re-encoding it. Chrome picks the format from the extension and accepts `.jpg` but
not `.jpeg`. Both scales are folded into the cache key, so retuning one re-renders rather
than serving images made at the old setting.

**No SVG in the content.** xelatex cannot embed SVG, so an SVG figure in a content repo is
dropped from the PDF. The only SVG in the build is the cover, which the builder generates.
Content should use a ```` ```svg ```` diagram, which the builder rasterizes, or a PNG.

## Table column widths

Once a pipe-table line runs past 72 characters, pandoc takes the column widths from the
dashes in the `| --- |` separator, so a prose column can come out a tenth of the page wide.
A shorter table gets no widths and is set narrow and centred. `table-widths.lua` sets
every table to the full measure and sizes each column by the text it holds, header
included, never below its longest word. It runs for both formats, before
`table-rules.lua`, which turns each table into raw LaTeX.

## Separated table rows

pandoc leaves nothing between body rows in either format, and rows of wrapped prose run
together. Both formats get modest cell padding and a hairline above each row (a quarter
black in the PDF, `#ccc` in the EPUB), with a darker rule under the header. The padding is
modest because every point of it adds pages to a table-heavy book.

- **PDF.** The rules cannot come from the preamble. Inside a `longtable` the row
  terminator is longtable's own `\LT@tabularcr`, so patching `\\` does nothing and
  patching `\LT@tabularcr` breaks the header row. `table-rules.lua` re-renders each table
  through pandoc's own LaTeX writer and inserts the rules into the result. The table then
  comes back as a raw block, so pandoc no longer sees a table, and the build passes
  `-V tables=true` to keep `longtable` and `booktabs` loaded.
- **EPUB.** `--css` **replaces** pandoc's default stylesheet rather than adding to it,
  which drops the whole baseline typography. So the build writes pandoc's own default out
  with `--print-default-data-file epub.css` and layers `epub.css` on top. That also keeps
  the default in step with the installed pandoc.

## Blockquotes as callouts

A blockquote is drawn as a callout, the same in both formats: warm paper (`#FAF4E8`) with
a 3pt amber bar (`#EFAE16`) down the left edge and the indent dropped. The PDF gets it from
`mdframed`, redefining the `quote` environment. Not the `framed` package's `snugshade`: it
draws no rule and takes its colour from `shadecolor`, which pandoc's code highlighting
already uses. The EPUB gets the same from `epub.css`.

## The PDF layout

A reading book rather than a paper: the `book` class one-sided on A4, 11pt on 1.15
leading, 2.5cm/2.8cm margins, `--top-level-division=chapter` so a folder opens a chapter
on a fresh page, and running heads carrying the chapter title.

Long inline code gets breakpoints from `code-breaks.lua`, because identifiers like
`iam.disableServiceAccountKeyCreation` are otherwise unbreakable and run into the margin.
It allows a break only after a space, dot, slash, colon, hyphen or underscore, or between
a lower- and an upper-case letter, and leaves code under 12 characters alone. `seqsplit`,
which breaks between any two characters, cannot be used: it fails on the `\^{}` pandoc
writes for a caret.

Code blocks take their colours from `highlight.theme`: pandoc's `pygments` with five token styles changed for ```` ```eton ```` fences, which `eton.xml` defines for pandoc. A `"Name"` head is red and bold, the marks `:=`, `::`, `->` purple and bold, brackets amber, other symbols magenta, a `//` comment grey italic: the site's colours (arrmatura-markdown's `highlight`) set for paper.

The PDF sets `Times New Roman` with `Menlo` for code, the fonts verified to cover the
box-drawing characters diagrams use. If xelatex reports either missing, the PDF is built
again without them, with those glyphs dropped and a warning; any other failure fails the
build at once.

Maths symbols neither font carries fall back to DejaVu Sans, and `⨉` and `𝟙`, which DejaVu lacks, to STIX Two Math (`PDF_FALLBACKS` in `build.ts`). A "Missing character" line in the build log names a symbol to add there.
