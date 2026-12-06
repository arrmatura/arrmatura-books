import { HEADING_RE } from "./consts";
import { outsideFences } from "./outsideFences";

/** Demote every ATX heading by `by` levels, ignoring fenced code blocks. */
export function shiftHeadings(text: string, by = 1): string {
  return outsideFences(text, (bare) => {
    const heading = HEADING_RE.exec(bare);
    if (!heading) return bare;
    const level = heading[1].length + by;
    if (level > 6) throw new Error(`heading would exceed level 6: ${JSON.stringify(bare)}`);
    return "#".repeat(level) + heading[2];
  });
}
