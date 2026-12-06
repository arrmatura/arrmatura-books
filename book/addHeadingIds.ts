import { HEADING_RE } from "./consts";
import { outsideFences } from "./outsideFences";
import { slugify } from "./slugify";

/**
 * Give every heading an explicit, globally unique id.
 *
 * A level-1 heading is the document itself, so it takes the document's anchor.
 * Everything below is namespaced under it, because section names like 'Best
 * Practices' repeat across chapters and a renderer would silently renumber them.
 */
export function addHeadingIds(text: string, documentAnchor: string): string {
  const seen = new Map<string, number>();
  return outsideFences(text, (bare) => {
    const heading = HEADING_RE.exec(bare);
    if (!heading) return bare;
    const [, hashes, textPart] = heading;
    let anchor = hashes.length === 1 ? documentAnchor : `${documentAnchor}--${slugify(textPart)}`;
    const repeats = seen.get(anchor) ?? 0;
    seen.set(anchor, repeats + 1);
    if (repeats) anchor = `${anchor}-${repeats}`;
    return `${hashes}${textPart.trimEnd()} {#${anchor}}`;
  });
}
