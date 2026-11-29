import { splitLines } from "../utils/splitLines";

/** The top-level `key: value` fields of a frontmatter block, comments and blank lines skipped. */
export function parseFields(frontmatter: string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const line of splitLines(frontmatter)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    fields[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  return fields;
}
