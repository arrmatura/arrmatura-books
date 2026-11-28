const OPENER = "---\n";
const CLOSER = "\n---\n";

/**
 * A markdown file's frontmatter block, its YAML without the `---` lines, and the body after it,
 * leading blank lines dropped.
 *
 * A file with no block has a null `frontmatter`. An unterminated block throws, because where the
 * body starts is then a guess. A leading byte-order mark and CRLF line endings are normalized away
 * first: left in, they would hide the block, and its YAML would read as body text.
 */
export function splitFrontmatter(raw: string): { frontmatter: string | null; body: string } {
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!text.startsWith(OPENER)) return { frontmatter: null, body: text };
  const end = text.indexOf(CLOSER, OPENER.length - 1);
  if (end === -1) throw new Error("unterminated frontmatter");
  return { frontmatter: text.slice(OPENER.length, end + 1), body: text.slice(end + CLOSER.length).replace(/^\n+/, "") };
}
