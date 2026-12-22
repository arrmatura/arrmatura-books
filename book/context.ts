/**
 * Where things live: the content repo the book is built in, and the book's inputs in it.
 *
 * The builder runs in the content repo (`npm run book` there), so ROOT is the working
 * directory. Its own pandoc filters and stylesheet sit beside this module.
 */

import * as path from "node:path";
import { fileURLToPath } from "node:url";

/** The content repo's root: the working directory of `npm run book`. */
export const ROOT = process.cwd();

export const BUILD = path.join(ROOT, "build");

// Content-addressed: a diagram is named by a digest of its own source, so an
// unchanged diagram is never rendered twice.
export const DIAGRAMS = path.join(BUILD, "diagrams");

// The site's compiled stylesheet (its `npm run build:css`): the diagrams are drawn in its theme.
export const SITE_CSS = path.join(ROOT, "www", "dist", "index.css");

const BOOK_DIR = path.dirname(fileURLToPath(import.meta.url));

export const TABLE_WIDTHS = path.join(BOOK_DIR, "table-widths.lua");

export const TABLE_RULES = path.join(BOOK_DIR, "table-rules.lua");

export const CODE_BREAKS = path.join(BOOK_DIR, "code-breaks.lua");

export const EPUB_CSS = path.join(BOOK_DIR, "epub.css");

// The Eton notation for pandoc's highlighter, and the code colours: pygments with the site's Eton colours.
export const ETON_SYNTAX = path.join(BOOK_DIR, "eton.xml");

export const HIGHLIGHT_THEME = path.join(BOOK_DIR, "highlight.theme");

export const DIAGRAM_PAGE = path.join(BOOK_DIR, "diagram-page.ts");

// The content repo's own content model, optional: see ContentModel in build.ts.
export const CONTENT = path.join(ROOT, "book", "content.ts");

/** The cover's palette. package.json `book.coverColors` overrides any of them. */
export type CoverColors = {
  paper: string;
  ink: string;
  muted: string;
  accent: string;
};

export const COVER_COLORS: CoverColors = { paper: "#0A1017", ink: "#F4F7FA", muted: "#8FA3B3", accent: "#4FD8E4" };

/** Pandoc's metadata for the book: package.json `book` but `coverPhoto` and `coverColors`, over its `author`, `copyright` and `description`. */
export type Metadata = {
  title: string;
  subtitle?: string;
  author?: string;
  [field: string]: unknown; // language, rights, description, subject, identifier: pandoc's own
};

/** The book: where its markdown comes from and where its outputs go. All paths absolute. */
export type Site = {
  name: string; // package.json `name`; names the outputs
  src: string; // the content repo root
  docs: string; // src/docs, the markdown the book is made from
  build: string; // src/build
  metadata: Metadata;
  coverPhoto: string; // package.json `book.coverPhoto`, default src/cover.png
  coverColors: CoverColors;
};
