/// <reference types="node" />
// Validates glossary definition lists in a content repo's docs (see its CLAUDE.md). Run in the
// content repo, as its `npm run check:glossary`:
//
//   git ls-files 'docs/*.md' | xargs bun ../../libs/arrmatura-books/scripts/check-glossary.ts
//
// A glossary entry is a markdown definition list entry (the extended syntax at
// markdownguide.org/extended-syntax): a term alone on its line, the definition on the next line
// behind a colon, and a blank line before the next term.
//
//   Solution
//   : an artificial phenomenon a Team designs for someone outside it
//
// Definition lists are used in a book for exactly one thing, so every one of them is in scope and
// no header row is needed to mark them. Comparisons, ladders and nav tables stay tables and are not
// read here. Files with no definition list are skipped, making this safe to run over every doc.
//
// Errors (exit 1) cover the mechanically decidable rules: entries a renderer would silently fold
// together, duplicate terms, self-restating definitions, trailing periods, and pairs of terms that
// define each other. Indirect loops and oversized lists print as notes and do not fail the run. The
// remaining rules — casing of cross-references, grounding, whether a term earns its row — need
// human judgement and are deliberately not checked here.

import { readFileSync } from "node:fs";
import { aliases } from "./impl/aliases";
import { parse } from "./impl/parse";

/** Drops the inline markup that is not prose. */
const stripMarkup = (definition: string) =>
  definition.trim().replaceAll("<br>", " ").replaceAll("<br/>", " ").replace(/[*`_]/g, "").trim();

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Each distinct reference cycle as a list of terms, its first term repeated at the end. */
function findCycles(graph: Map<string, Set<string>>): string[][] {
  const cycles: string[][] = [];
  const state = new Map<string, "open" | "done">();
  const stack: string[] = [];

  const visit = (node: string) => {
    state.set(node, "open");
    stack.push(node);
    for (const next of [...(graph.get(node) ?? [])].sort()) {
      if (state.get(next) === "open") cycles.push([...stack.slice(stack.indexOf(next)), next]);
      else if (!state.has(next)) visit(next);
    }
    stack.pop();
    state.set(node, "done");
  };

  for (const node of [...graph.keys()].sort()) {
    if (!state.has(node)) visit(node);
  }

  const seen = new Set<string>();
  return cycles.filter((cycle) => {
    const key = [...new Set(cycle)].sort().join("\0");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function checkFile(path: string): { errors: string[]; notes: string[] } {
  const { rows, findings } = parse(readFileSync(path, "utf8"));
  if (!rows.length) return { errors: [], notes: [] };

  const errors = findings.filter((f) => !f.note).map((f) => `${path}:${f.line}: ${f.message}`);
  const notes = findings.filter((f) => f.note).map((f) => `${path}:${f.line}: ${f.message}`);

  const seen = new Map<string, number>();
  for (const { term, line } of rows) {
    const first = seen.get(term);
    if (first !== undefined) errors.push(`${path}:${line}: '${term}' is already defined on line ${first}`);
    else seen.set(term, line);
  }

  // Map every spelling of every defined term, singular and plural, back to its canonical term.
  const lookup = new Map<string, string>();
  for (const term of seen.keys()) {
    for (const form of aliases(term)) {
      if (!lookup.has(form)) lookup.set(form, term);
    }
  }

  const graph = new Map<string, Set<string>>();
  for (const { term, definition, line } of rows) {
    const prose = stripMarkup(definition);
    if (prose.endsWith(".")) errors.push(`${path}:${line}: definition of '${term}' ends with a period`);

    const targets = new Set<string>();
    for (const [form, canonical] of lookup) {
      if (!new RegExp(`(?<![\\p{L}\\p{N}_-])${escapeRegExp(form)}(?![\\p{L}\\p{N}_-])`, "u").test(prose)) continue;
      if (canonical === term) errors.push(`${path}:${line}: definition of '${term}' restates the term`);
      else targets.add(canonical);
    }
    graph.set(term, targets);
  }

  for (const cycle of findCycles(graph)) {
    const trail = cycle.join(" -> ");
    if (cycle.length === 3) {
      // A -> B -> A: the two terms define each other
      errors.push(
        `${path}:${seen.get(cycle[0])}: '${cycle[0]}' and '${cycle[1]}' define each other (${trail}); state the relationship once, in one direction`
      );
    } else {
      notes.push(`${path}:${seen.get(cycle[0])}: indirect reference loop ${trail}`);
    }
  }

  return { errors, notes };
}

function main(paths: string[]): number {
  const results = paths.map(checkFile);
  const errors = results.flatMap((result) => result.errors);
  const notes = results.flatMap((result) => result.notes);

  if (notes.length) {
    console.log("Glossary notes (not failures):\n");
    for (const note of notes) console.log(`  - ${note}`);
    console.log();
  }

  if (!errors.length) return 0;

  console.log("Glossary check failed:\n");
  for (const error of errors) console.log(`  - ${error}`);
  console.log(`\n${errors.length} issue(s) in ${paths.length} file(s). See CLAUDE.md ('Glossary conventions').`);
  return 1;
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
