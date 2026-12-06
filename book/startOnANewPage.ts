/**
 * Open a document on a fresh page, in both formats.
 *
 * A folder's index.md is a \chapter and already breaks; its siblings are \section,
 * which does not, so the PDF needs an explicit \clearpage. The EPUB has no pages of
 * its own, but a paginated reader honours a CSS break, and pandoc puts a heading's
 * classes on the <section> it wraps — so the opening heading is marked `.document`
 * and book/epub.css hangs the break on that.
 */
export function startOnANewPage(body: string): string {
  const marked = body.replace(DOCUMENT_HEADING_RE, "$1 .document}");
  return `${PAGE_BREAK}\n\n${marked}`;
}

// A raw block rather than a bare \clearpage line: the explicit syntax needs no
// markdown extension to be read as LaTeX, and every other writer drops it.
const PAGE_BREAK = "```{=latex}\n\\clearpage\n```";

const DOCUMENT_HEADING_RE = /^(#{1,6} .*\{#[^}\s]+)\}/;
