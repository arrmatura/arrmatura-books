import { HEADING_RE } from "./consts";
import { fencedLines } from "./fencedLines";

/** The text of the first level-1 heading outside fenced code, or null if there is none. */
export function topHeading(body: string): string | null {
  const lines = body.split("\n");
  const fenced = fencedLines(lines);
  for (const [i, bare] of lines.entries()) {
    if (fenced[i]) continue;
    const heading = HEADING_RE.exec(bare);
    if (heading && heading[1].length === 1) return heading[2].replace(/\s+#+\s*$/, "").trim();
  }
  return null;
}
