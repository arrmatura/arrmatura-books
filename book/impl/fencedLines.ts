const FENCE_RE = /^ {0,3}(?<marker>`{3,}|~{3,})\s*(?<info>.*)$/;

/**
 * For each of `lines`, whether it belongs to a fenced code block: a fence of its own, or code inside one.
 *
 * Code holds markdown samples whose `#` lines and brackets are neither headings nor links. As in
 * CommonMark, a fence opens on three or more backticks or tildes, indented by at most three
 * spaces, and closes only on a marker of the same character, at least as long, with no info
 * string — so a `~~~` or a shorter run inside a block is code. An unclosed fence runs to the end.
 */
export function fencedLines(lines: string[]): boolean[] {
  let fence: string | null = null;
  return lines.map((line) => {
    const match = FENCE_RE.exec(line);
    const marker = match?.groups?.marker;
    if (fence === null) {
      if (marker) fence = marker;
      return !!marker;
    }
    const closes = !!marker && marker[0] === fence[0] && marker.length >= fence.length && !match?.groups?.info.trim();
    if (closes) fence = null;
    return true;
  });
}
