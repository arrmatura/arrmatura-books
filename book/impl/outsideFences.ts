import { fencedLines } from "../fencedLines";

/** Apply `transform` to every line of `text` outside fenced code (see `fencedLines`); a null drops the line. */
export function outsideFences(text: string, transform: (bare: string) => string | null): string {
  const lines = text.split("\n");
  const fenced = fencedLines(lines);
  const kept = lines.map((bare, i) => (fenced[i] ? bare : transform(bare)));
  return kept.filter((line) => line !== null).join("\n");
}
