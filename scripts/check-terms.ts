/// <reference types="node" />
// Fails on a term in code style that no page defines, and on a term two entries define. Run in the content repo, as its
// `npm run check:terms`:
//
//   git ls-files 'docs/*.md' | xargs bun ../../libs/arrmatura-books/scripts/check-terms.ts [--also <dir>]...
//
// A term is defined by a definition-list entry (`Space *(Prastora)*` defines `Space`; a trailing
// `(…)` or `*(…)*` is a gloss, not part of the name) or by a bold code span (`=: **`Axes`**`,
// `called **`Predicate`**`), or by the bold lead of a table row or a list item (`| **Root** |`,
// `- **Name** — gloss`). Its other forms count too: the other number (`Points`, `Axis` for `Axes`,
// `Leaves` for `Leaf`) and, for a name of several words, the one word a formula writes
// (`PartialOrder` for `Partial order`). On its own page, a parameter of a formula (`Hover` in
// `> `⊆ <Hover> { … }``) counts as defined.
//
// A reference is a code span in prose, outside fences and `> formula` lines, that reads as a name:
// capitalized words with a lowercase letter, so `Z`, `DOM` and `A ⊆ B` are left alone.
//
// A term is defined once: two definition-list entries naming it fail, on one page or two, `--also` pages
// included, when one of them is on a checked page.
//
// `--also <dir>` reads every markdown file under `dir` for definitions only: a book that continues
// another one passes the other's `docs` folder.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { aliases } from "./impl/aliases";
import { parse } from "./impl/parse";
import { proseLines } from "./impl/proseLines";

const BOLD_CODE_RE = /\*\*`([^`]+)`\*\*/g;
const BOLD_LEAD_RE = /^(?:\| \*\*([^*]+)\*\* \||- \*\*([^*]+)\*\* —)/gm;
const CODE_SPAN_RE = /`([^`\n]+)`/g;
const NAME_RE = /^[A-Z][A-Za-z]*(?:[ -][A-Z][A-Za-z]*)*$/;
const GLOSS_RE = /\s*(?:\*\([^)]*\)\*|\([^)]*\))\s*$/;

/** The names an entry defines: its term line without the trailing glosses and parameters, split at ` / `. */
function namesOf(term: string): string[] {
  let name = term.replace(/\\\*/g, "");
  while (GLOSS_RE.test(name)) name = name.replace(GLOSS_RE, "");
  return name.split(" / ").map((part) => part.replace(/<.*>$/, "").trim());
}

/** `name` in every spelling a page may use: its other number, an irregular plural, and its words joined. */
function formsOf(name: string): string[] {
  const irregular = [/is$/, /es$/, /f$/, /ves$/].flatMap((re, i) =>
    re.test(name) ? [name.replace(re, ["es", "is", "ves", "f"][i])] : []
  );
  const joined = name.includes(" ") ? [name.replace(/ (\p{L})/gu, (_, c: string) => c.toUpperCase())] : [];
  return [...aliases(name), ...irregular, ...joined];
}

/** The parameters the `> formula` lines of `text` name: `Hover` in `⊆ <Hover> { … }`. */
const parametersIn = (text: string): string[] =>
  [...text.matchAll(/^>.*$/gm)].flatMap(([line]) =>
    [...line.matchAll(/<([^<>]+)>/g)].flatMap((m) => m[1].split(",").map((part) => part.trim()))
  );

/** Every name `text` defines. */
function definedIn(text: string): string[] {
  return [
    ...parse(text).rows.flatMap((row) => namesOf(row.term)),
    ...[...text.matchAll(BOLD_CODE_RE)].map((m) => m[1]),
    ...[...text.matchAll(BOLD_LEAD_RE)].map((m) => m[1] ?? m[2]),
  ];
}

/** Every markdown file under `dir`. */
const markdownUnder = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => join(entry.parentPath, entry.name));

function main(args: string[]): number {
  const also = args.flatMap((arg, i) => (args[i - 1] === "--also" ? markdownUnder(arg) : []));
  const paths = args.filter((arg, i) => arg !== "--also" && args[i - 1] !== "--also");
  const texts = new Map(paths.map((path) => [path, readFileSync(path, "utf8")]));

  const defined = new Set<string>();
  const entries = new Map<string, string[]>();
  const sources: [string, string][] = [
    ...texts,
    ...also.map((path) => [path, readFileSync(path, "utf8")] as [string, string]),
  ];
  for (const [path, text] of sources) {
    for (const name of definedIn(text)) for (const form of formsOf(name)) defined.add(form);
    for (const row of parse(text).rows)
      for (const name of namesOf(row.term)) entries.set(name, [...(entries.get(name) ?? []), `${path}:${row.line}`]);
  }

  const errors: string[] = [];
  for (const [name, places] of entries) {
    if (places.length > 1 && places.some((place) => texts.has(place.slice(0, place.lastIndexOf(":")))))
      errors.push(`\`${name}\` is defined twice: ${places.join(", ")}`);
  }
  for (const [path, text] of texts) {
    const parameters = new Set(parametersIn(text));
    for (const [lineno, line] of proseLines(text)) {
      if (line.startsWith(">")) continue;
      for (const [, span] of line.matchAll(CODE_SPAN_RE)) {
        if (NAME_RE.test(span) && /[a-z]/.test(span) && !defined.has(span) && !parameters.has(span)) {
          errors.push(`${path}:${lineno}: \`${span}\` is defined on no page`);
        }
      }
    }
  }

  if (!errors.length) {
    console.log(`✅ check-terms: every term in code style is defined (${paths.length} file(s))`);
    return 0;
  }
  for (const error of errors) console.log(`  - ${error}`);
  console.log(`\n${errors.length} term error(s) in ${paths.length} file(s).`);
  return 1;
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
