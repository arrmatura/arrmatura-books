/// <reference types="node" />
// Writes a content repo's glossary, www/glossary.json: every definition-list term in its docs (see
// check-glossary.ts for the syntax), mapped to its definition as markdown. Run in the content repo,
// as its `npm run glossary`:
//
//   git ls-files 'docs/*.md' | xargs bun ../../libs/arrmatura-books/scripts/build-glossary.ts
//
// A term defined in several files keeps its first definition in the given order, so the earliest
// chapter wins; each one dropped prints as a note. Relative links are reduced to their text, since
// they resolve against the defining file and not against the page that shows the definition. Each
// term is one key, as written, holding its `definition` and its `labels`: the other spellings of it
// that the docs write as a code span, so the reader, `glossaryDefinition`, only matches text.
// A `*DEF*:` paragraph defines each term it calls in bold code too (see `calledEntries`).

import { readFileSync, writeFileSync } from "node:fs";
import { fencedLines } from "../book/fencedLines";
import type { Glossary } from "../src/types";
import { aliases } from "./impl/aliases";
import { parse } from "./impl/parse";
import { splitLines } from "./utils/splitLines";

const GLOSSARY_FILE = "www/glossary.json";
const RELATIVE_LINK_RE = /\[([^\]]+)\]\((?!https?:)[^)]*\)/g;
const CODE_SPAN_RE = /`([^`\n]+)`/g;

const DEF_RE = /^\*DEF\*:\s+/;
const CALLED_TERM_RE = /\*\*`([^`\n]+)`\*\*/g;

/** One glossary entry as a page writes it: the term, its definition and the line it opens on. */
type Entry = { term: string; definition: string; line: number; labels: string[] };

/** The markdown of the definition opening at `start`: its first line and its indented blocks. */
function definitionAt(lines: string[], start: number): string {
  const body = [lines[start].replace(/^:\s+/, "")];
  for (let index = start + 1; index < lines.length && /^(\s|$)/.test(lines[index]); index++) {
    body.push(lines[index].replace(/^ {1,4}/, ""));
  }
  return body.join("\n").trimEnd().replace(RELATIVE_LINK_RE, "$1");
}

/**
 * The entries of each `*DEF*:` paragraph outside code fences: every term it calls in bold code,
 * `*called* **`constructive`**, *otherwise* **`divergent`**`, defined by the whole paragraph. A
 * called term is a bare name, so its labels are its other number alone, not `labelsOf`'s `A (B)` names.
 */
function calledEntries(lines: string[]): Entry[] {
  const fenced = fencedLines(lines);
  return lines.flatMap((text, index) => {
    if (fenced[index] || !DEF_RE.test(text)) return [];
    const body = [text.replace(DEF_RE, "")];
    for (let next = index + 1; next < lines.length && lines[next].trim(); next++) body.push(lines[next]);
    const definition = body.join("\n").trimEnd().replace(RELATIVE_LINK_RE, "$1");
    return [...definition.matchAll(CALLED_TERM_RE)].map(([, term]) => ({
      term,
      definition,
      line: index + 1,
      labels: aliases(term).filter((form) => form !== term),
    }));
  });
}

/**
 * Every other spelling of `term`: its singular or plural, or, for an `A (B)` or `A/B` term, each
 * name it goes by in both — `Identity Provider (IdP)` -> `Identity Provider`, `Identity Providers`, `IdP`, `IdPs`.
 * Its markup goes first: emphasis and escaped stars, and a trailing type parameter — `Set *(Sito)*` reads
 * as `Set (Sito)`, `Array<X>` as `Array`.
 */
function labelsOf(term: string): string[] {
  const plain = term.replace(/\\?\*/g, "").replace(/<[^<>]*>$/, "");
  const names = (plain.match(/^(.+?)\s*\((.+)\)$/)?.slice(1) ?? [plain])
    .flatMap((name) => name.split(/\s*\/\s*/))
    .map((name) => name.replaceAll("`", ""));
  const forms = names.flatMap(aliases);
  return [...new Set(forms)].filter((form) => form !== term);
}

function main(paths: string[]) {
  const glossary: Glossary = {};
  const sources = new Map<string, string>();
  const texts = paths.map((path) => readFileSync(path, "utf8"));
  const spans = new Set(texts.flatMap((text) => [...text.matchAll(CODE_SPAN_RE)].map(([, span]) => span)));

  for (const [index, path] of paths.entries()) {
    const text = texts[index];
    const lines = splitLines(text);
    const listed = parse(text).rows.map(({ term, line }): Entry => {
      return { term, line, definition: definitionAt(lines, line - 1), labels: labelsOf(term) };
    });
    const entries = [...listed, ...calledEntries(lines)].sort((a, b) => a.line - b.line);
    for (const { term, line, definition, labels } of entries) {
      const source = sources.get(term);
      if (source) {
        console.log(`  - '${term}': kept ${source}, dropped ${path}:${line}`);
        continue;
      }
      sources.set(term, `${path}:${line}`);
      glossary[term] = { labels: labels.filter((label) => spans.has(label)), definition };
    }
  }

  writeFileSync(GLOSSARY_FILE, `${JSON.stringify(glossary, null, 2)}\n`);
  console.log(`✅ ${sources.size} terms of ${paths.length} files -> ${GLOSSARY_FILE}`);
}

main(process.argv.slice(2));
