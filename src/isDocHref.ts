/** A path to a markdown document: no scheme, and `.md` ends the path, before any `?query` or `#anchor`. */
const DOC_HREF_RE = /^(?![a-z][\w+.-]*:)[^?#]*\.md(?:[?#]|$)/i;

/** Whether a link inside a document points at another document of the book, which the app shows in place. */
export const isDocHref = (href: string | null | undefined): boolean => DOC_HREF_RE.test(href ?? "");
