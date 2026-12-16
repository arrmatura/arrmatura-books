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

import { readFileSync, writeFileSync } from "node:fs";
import type { Glossary } from "../src/types";
import { aliases } from "./impl/aliases";
import { parse } from "./impl/parse";
import { splitLines } from "./utils/splitLines";

const GLOSSARY_FILE = "www/glossary.json";
const RELATIVE_LINK_RE = /\[([^\]]+)\]\((?!https?:)[^)]*\)/g;
const CODE_SPAN_RE = /`([^`\n]+)`/g;

/** The markdown of the definition opening at `start`: its first line and its indented blocks. */
function definitionAt(lines: string[], start: number): string {
  const body = [lines[start].replace(/^:\s+/, "")];
  for (let index = start + 1; index < lines.length && /^(\s|$)/.test(lines[index]); index++) {
    body.push(lines[index].replace(/^ {1,4}/, ""));
  }
  return body.join("\n").trimEnd().replace(RELATIVE_LINK_RE, "$1");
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
    for (const { term, line } of parse(text).rows) {
      const source = sources.get(term);
      if (source) {
        console.log(`  - '${term}': kept ${source}, dropped ${path}:${line}`);
        continue;
      }
      sources.set(term, `${path}:${line}`);
      const labels = labelsOf(term).filter((label) => spans.has(label));
      glossary[term] = { labels, definition: definitionAt(lines, line - 1) };
    }
  }

  writeFileSync(GLOSSARY_FILE, `${JSON.stringify(glossary, null, 2)}\n`);
  console.log(`✅ ${sources.size} terms of ${paths.length} files -> ${GLOSSARY_FILE}`);
}

main(process.argv.slice(2));
