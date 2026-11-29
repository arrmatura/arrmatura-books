import { fencedLines } from "../../book/fencedLines";
import { splitLines } from "../utils/splitLines";

/** Every line outside a fenced code block (see `fencedLines`), with its 1-based number. */
export function proseLines(text: string): [number, string][] {
  const lines = splitLines(text);
  const fenced = fencedLines(lines);
  return lines.map((line, index): [number, string] => [index + 1, line]).filter((_, index) => !fenced[index]);
}
