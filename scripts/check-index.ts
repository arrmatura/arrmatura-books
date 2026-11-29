/// <reference types="node" />
// Validates the index pages of a content repo's docs. Run in the content repo, as its
// `npm run check:index`:
//
//   git ls-files 'docs/*.md' | xargs bun ../../libs/arrmatura-books/scripts/check-index.ts
//
// Two rules hold for every `index.md` among the files it is given:
//
//   - It lists every page under its folder: a page beside it by a link to the page, a deeper page
//     by a link to the page or to an `index.md` between the two. A page in a deeper `_` folder is
//     left out of the book, so only the indexes inside that folder must list it.
//   - An entry `- [text](page.md) — summary` repeats the page's frontmatter: `text` is its `title`,
//     `summary` its `description`.
//
// A link to a missing page is not reported here: `check-links.ts` owns that.

import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { errorMessage } from "../book/errorMessage";
import { splitFrontmatter } from "../book/splitFrontmatter";
import { parseFields } from "./impl/parseFields";
import { proseLines } from "./impl/proseLines";

const INDEX_NAME = "index.md";
const PAGE_LINK_RE = /\[[^[\]]*\]\((?<target>[^()\s#]+\.md)(?:#[^()\s]*)?\)/g;
const ENTRY_RE = /^\s*[-*] \[(?<text>[^[\]]*)\]\((?<target>[^()\s#]+\.md)\) — (?<summary>.+?)\s*$/;
const EXTERNAL_RE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

/** A frontmatter value without its YAML quotes: `"a \"b\""` -> `a "b"`, `'it''s'` -> `it's`. */
function unquote(value: string): string {
  const quoted = /^(?<quote>["'])(?<inner>.*)\k<quote>$/.exec(value)?.groups;
  if (!quoted) return value;
  return quoted.quote === '"' ? quoted.inner.replace(/\\(["\\])/g, "$1") : quoted.inner.replace(/''/g, "'");
}

/** The frontmatter fields of the page at `path`, unquoted; a page with no frontmatter has none. */
function pageFields(path: string): Record<string, string> {
  const { frontmatter } = splitFrontmatter(readFileSync(path, "utf8"));
  const fields = Object.entries(parseFields(frontmatter ?? ""));
  return Object.fromEntries(fields.map(([key, value]) => [key, unquote(value)]));
}

/** Whether `page` sits in a `_` folder below `dir`: such a folder is left out of the book. */
function isLeftOut(page: string, dir: string): boolean {
  const folders = relative(dir, dirname(page)).split(sep);
  return folders.some((folder) => folder.startsWith("_"));
}

/** Whether `page` is linked from the index of `dir`: directly, or through an `index.md` between `dir` and the page. */
function isListed(page: string, dir: string, linked: Set<string>): boolean {
  if (linked.has(page)) return true;
  for (let folder = dirname(page); folder !== dir; folder = dirname(folder)) {
    if (linked.has(join(folder, INDEX_NAME))) return true;
  }
  return false;
}

/** What is wrong with the entry on `line`, which names an existing page, against that page's frontmatter. */
function entryErrors(where: string, entry: Record<string, string>, page: string): string[] {
  const { title, description } = pageFields(page);
  const errors: string[] = [];
  if (title !== undefined && entry.text !== title) {
    errors.push(`${where}: '${entry.text}' is not the title of ${entry.target}: '${title}'`);
  }
  if (description !== undefined && entry.summary !== description) {
    errors.push(`${where}: the summary of ${entry.target} is not its description: '${description}'`);
  }
  return errors;
}

/** The errors of one index: `pages` are the absolute paths of every page that some index must list. */
function checkIndex(index: string, pages: string[]): string[] {
  const dir = resolve(dirname(index));
  const linked = new Set<string>();
  const errors: string[] = [];

  try {
    for (const [lineno, line] of proseLines(readFileSync(index, "utf8"))) {
      for (const link of line.matchAll(PAGE_LINK_RE)) {
        const target = link.groups?.target as string;
        if (!EXTERNAL_RE.test(target)) linked.add(resolve(dir, target));
      }
      const entry = ENTRY_RE.exec(line)?.groups;
      if (!entry || EXTERNAL_RE.test(entry.target)) continue;
      const page = resolve(dir, entry.target);
      if (existsSync(page)) errors.push(...entryErrors(`${index}:${lineno}`, entry, page));
    }
  } catch (error) {
    return [`${index}: ${errorMessage(error)}`];
  }

  const own = pages.filter((page) => page.startsWith(dir + sep) && !isLeftOut(page, dir));
  const unlisted = own.filter((page) => !isListed(page, dir, linked));
  return [...errors, ...unlisted.map((page) => `${index}: does not list ${relative(dir, page)}`)];
}

function main(paths: string[]): number {
  const indexes = paths.filter((path) => basename(path) === INDEX_NAME);
  const pages = paths.filter((path) => basename(path) !== INDEX_NAME).map((path) => resolve(path));
  const errors = indexes.flatMap((index) => checkIndex(index, pages));
  if (!errors.length) return 0;

  console.log("Index check failed:\n");
  for (const error of errors) console.log(`  - ${error}`);
  const files = new Set(errors.map((error) => error.split(":", 1)[0])).size;
  console.log(`\n${errors.length} issue(s) in ${files} of ${indexes.length} index file(s) checked.`);
  return 1;
}

process.exit(main(process.argv.slice(2)));
