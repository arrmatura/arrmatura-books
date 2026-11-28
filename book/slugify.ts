const INLINE_LINK_RE = /!?\[(?<text>[^[\]]*)\]\([^()]*\)/g;
// Python's `\w`: any letter, number or underscore.
const UNSLUGGABLE_RE = /[^\p{L}\p{N}_\- ]/gu;

/** Drops the markup a renderer would not put in the heading's text: a link keeps its text, emphasis and code marks go. */
const stripInlineMarkdown = (title: string) =>
  title.replace(INLINE_LINK_RE, (_, text: string) => text).replace(/[*`]/g, "");

/**
 * The anchor GitHub generates for a heading.
 *
 * Lowercase the text, drop every character that is not a word character, a space, or a hyphen,
 * then replace spaces with hyphens. Dropping a character leaves the spaces around it behind, so
 * 'Violations & Smells' becomes 'violations--smells'.
 */
export const slugify = (title: string): string =>
  stripInlineMarkdown(title).trim().toLowerCase().replace(UNSLUGGABLE_RE, "").replaceAll(" ", "-");
