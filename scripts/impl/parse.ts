import { fencedLines } from "../../book/fencedLines";
import { splitLines } from "../utils/splitLines";

/**
 * The entries of `text` and the structure findings around them.
 *
 * Reads the file line by line rather than with one regex, because an entry is defined by its
 * neighbours: a line is a term only because the next line is a definition, and an entry belongs to
 * the run of entries around it.
 */
export function parse(text: string): { rows: Row[]; findings: Finding[] } {
  const lines = splitLines(text);
  const fenced = fencedLines(lines);
  const rows: Row[] = [];
  const findings: Finding[] = [];
  let run = 0;
  let index = 0;

  /** A bare line whose successor is a definition — that is what makes a term. */
  const isTerm = (pos: number) =>
    pos + 1 < lines.length &&
    !!lines[pos].trim() &&
    !NOT_A_TERM_RE.test(lines[pos]) &&
    !DEFINITION_RE.test(lines[pos]) &&
    DEFINITION_RE.test(lines[pos + 1].trimEnd());

  /** An unindented block sitting between one entry and the next. */
  const detachedBlock = (pos: number) => {
    let start = pos;
    while (start < lines.length && !lines[start].trim()) start++;
    if (start === pos || start >= lines.length || !DETACHABLE_RE.test(lines[start])) return false;
    let end = start;
    while (end < lines.length && lines[end].trim()) end++;
    while (end < lines.length && !lines[end].trim()) end++;
    return isTerm(end);
  };

  while (index < lines.length) {
    const line = lines[index].trimEnd();

    if (fenced[index]) {
      index++;
      continue;
    }

    if (HEADING_RE.test(line)) {
      run = 0;
      index++;
      continue;
    }

    if (DEFINITION_RE.test(line)) {
      findings.push({ line: index + 1, message: "definition has no term above it" });
      index++;
      continue;
    }

    if (!isTerm(index)) {
      if (line.trim()) run = 0;
      index++;
      continue;
    }

    const term = line.trim();
    index++;
    let match: RegExpExecArray | null;
    while (index < lines.length && (match = DEFINITION_RE.exec(lines[index].trimEnd()))) {
      let definition = match.groups?.definition as string;
      const start = index;
      index++;
      // A line the author broke on purpose, with a trailing backslash, carries on the same
      // definition. Collect it, so a term named after the break still counts as a reference.
      while (index < lines.length && definition.endsWith("\\") && lines[index].trim()) {
        definition = `${definition.slice(0, -1)} ${lines[index].trim()}`;
        index++;
      }
      rows.push({ term, definition, line: start + 1 });
      // Two ways a definition loses content silently, both of which render without an error and
      // so cannot be caught by reading the output.
      //
      // A non-blank line here is folded into the definition above it, so the break the author
      // wrote disappears — and if that line was the next term, the whole entry disappears with
      // it. This is the definition-list version of a raw newline breaking a table row.
      while (index < lines.length && lines[index].trim() && !DEFINITION_RE.test(lines[index].trimEnd())) {
        findings.push({
          line: index + 1,
          message: `line after the definition of '${term}' is folded into it, losing the break; end the line above with a backslash, or indent this line by four spaces to make it a block of the definition`,
        });
        index++;
      }
      // An unindented block between two entries detaches from the definition above it: the
      // renderer closes the list, emits the block on its own, and opens a second list. Only
      // flagged between entries, where it cannot be the prose that follows the glossary.
      if (detachedBlock(index)) {
        findings.push({
          line: index + 2,
          message: `block after the definition of '${term}' is not indented, so it detaches from the definition and splits the list in two; indent it by four spaces`,
        });
      }
    }

    run++;
    if (run === MAX_TERMS_PER_LIST + 1) {
      // once per run, not once per term past the line
      findings.push({
        line: index,
        message: `more than ${MAX_TERMS_PER_LIST} terms run together here; consider splitting them under a new heading`,
        note: true,
      });
    }
  }

  return { rows, findings };
}

const DEFINITION_RE = /^:\s+(?<definition>.*)$/;

const HEADING_RE = /^(?<level>#{1,6})\s+(?<title>.+?)\s*$/;

// A term is a bare line of prose. Anything opening a block of its own — a list item, a quote, a
// table row, a heading, an indented code line — is not one.
const NOT_A_TERM_RE = /^(\s|[-*+>|#]|\p{Nd}+\.)/u;

// The block shapes that read as a continuation of the definition above them, and so have to be
// indented into it. A heading or a table is a structure of its own and separates two entries
// legitimately, so neither is listed here.
const DETACHABLE_RE = /^([-*+>]\s|\p{Nd}+\.\s)/u;

const MAX_TERMS_PER_LIST = 12;

type Row = { term: string; definition: string; line: number };

type Finding = { line: number; message: string; note?: boolean };
