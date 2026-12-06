import { outsideFences } from "./outsideFences";

/**
 * Close void HTML elements, so `<br>` becomes `<br/>`, outside fenced blocks.
 *
 * EPUB3 is XHTML, and pandoc passes raw inline HTML through verbatim rather than
 * parsing it. A bare `<br>` in a table cell therefore reaches the EPUB as a
 * mismatched tag, and a conforming reader abandons the rest of that page. The
 * glossary convention asks authors for `<br>` in a multi-line cell, so the builder is
 * the right place to make it well-formed. Fences are skipped: a fence is code, not
 * HTML, and a ```svg fence is XML, where a bare `<br>` would not parse.
 */
export function closeVoidTags(text: string): string {
  // trimEnd: the attribute group absorbs the space in `<br />`, which would
  // otherwise come back out as `<br />` rather than a uniform `<br/>`.
  return outsideFences(text, (bare) =>
    bare.replace(VOID_TAG_RE, (_, tag: string, attributes: string) => `<${tag}${attributes.trimEnd()}/>`)
  );
}

const VOID_TAG_RE = /<(br|hr|wbr|img)((?:\s[^>]*?)?)\s*\/?>/gi;
