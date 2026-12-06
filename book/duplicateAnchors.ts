import { HEADING_RE } from "./consts";
import { fencedLines } from "./fencedLines";
import { slugify } from "./slugify";

/** Heading slugs that occur more than once, which a renderer will rename. */
export function duplicateAnchors(markdown: string): string[] {
  const seen = new Map<string, number>();
  const duplicates: string[] = [];
  const lines = markdown.split("\n");
  const fenced = fencedLines(lines);
  for (const [i, line] of lines.entries()) {
    const heading = fenced[i] ? null : HEADING_RE.exec(line);
    if (!heading) continue;
    const explicit = EXPLICIT_ID_RE.exec(heading[2]);
    const slug = explicit ? explicit[1] : slugify(heading[2]);
    const count = (seen.get(slug) ?? 0) + 1;
    seen.set(slug, count);
    if (count === 2) duplicates.push(slug);
  }
  return duplicates;
}

const EXPLICIT_ID_RE = /\{#([^}\s]+)[^}]*\}\s*$/;
