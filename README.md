# Arrmatura Books

The docs-site kit: everything needed to turn a folder of markdown into a browsable
site.

## Purpose

Make a book site quick to build, without starting from scratch.

## Goals

- Provide a ready kit to build book sites on Arrmatura

## Install

```bash
npm install arrmatura-books 
```

## Usage

```ts
import { launchBook } from "arrmatura-books";

launchBook({
  app: { name: "My Book", logo: "/favicon.svg" },
  book: { indexUrl: "/index.json", docUrl: "/docs/*", scope: "docs" },
});
```

Every key but `components` becomes a resource, `R.<key>`; `components` adds the page's own CML. A
page that sets `window.autoLoad = true` before the module loads is launched with no options.

The page brings its own Tailwind + DaisyUI stylesheet and points `@source` at the kit's templates,
here from a content repo in `~/Projects/books/<name>`:

```css
@source "../../libs/arrmatura-books/cml/**/*.xml";
```

## Configuration

`App` reads `R.app` (`name`, `logo`) for the header and `R.book` for the content:

| `R.book` key | What |
| --- | --- |
| `indexUrl` | The site-tree index, in the format of a jsDelivr package listing with `?structure=tree`: `{ files: [{ type: "directory" \| "file", name, files? }] }` |
| `scope` | The index directory the tree shows, dropped from the document ids (`"docs"`) |
| `docUrl` | One document, `*` substituted with its id; `/docs/*` by default |

The document shown is the URL path, `index.md` at `/`. The page's `<html data-theme>` is the site's theme.

The book calls `initHotReload` (`arrmatura-web/hot`) on the root it launches: on localhost a rebuild of `www/dist` swaps the
stylesheet or relaunches the app in place. It follows `/__hot` of the page's own server, which the
site runs in its `npm start`:

```bash
arrmatura-web serve --hot
```

The book shows in one of two views, switched from the header and kept per reader in `@docs.view`:

- **Classic**: the sidebar tree and the open document, with `DocOutline`, its H2 and H3 sections,
  aside on a wide screen.
- **Roadmap**: `BookRoadmap`, in place of both, draws the tree as an SVG diagram: the top-level
  folders on a spine, each folder's docs branching off on one side, left and right by turns. A click
  on a doc, or on a folder with an `index.md`, opens it in a dialog. Read state is the sidebar tree's,
  `@treeState`.

A page overrides any component with a `<script type="application/cml" id="<Component>">` holding
its template. `Attribution`, the bar under the sidebar tree, is empty until the page fills it.

## Easy to get wrong

**`@bookIndex` is the tree's own.** `DocsTree` mounts `BookIndexTreeService` as `Ref="bookIndex"`,
and its `DocsTree.Dir` children read `@bookIndex.openPath` by that literal name. A page that
overrides `DocsTree` keeps that Ref, or the folders of the open document stay collapsed.

**Only a `.md` link stays in the app.** `MDLink.Book` hands a link to another document (a path
ending in `.md`, before any `?` or `#`) to `@browser.goto` unchanged; any other link without a host,
such as `../files/x.pdf` or `#anchor`, is a plain anchor the browser follows itself; a link with a
host opens in a new tab. The test is `isDocHref`, which `launchBook` registers: a page that launches
the kit's components another way registers it too.

**A code span finds its term in `R.glossary`.** `MDCodespan.Book` underlines a span that names a
glossary term, by its key or a label, and opens its definition on click; with no `glossary` resource
every span is a plain `MDCodespan`. A book builds the glossary with `scripts/build-glossary.ts` into
`www/glossary.json` and passes it as `launchBook({ glossary })`; the lookup is `glossaryDefinition`,
which `launchBook` registers.

## Development

```bash
npm run build:codegen  # registry.ts — generated, never hand-edited
npm run build          # the bundle in dist/, as the package `esbuild` config names it
npm run test           # bun test: <dir>/test/<Name>.test.ts beside the code; templates render in happy-dom (test-setup.ts)
npm run gates          # typecheck + lint + test
```
