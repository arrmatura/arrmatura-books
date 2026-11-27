// fontspec wraps its message across lines, each continuation led by `(fontspec)`.
const CONTINUATION_RE = /\s*\n\(fontspec\)\s+/g;
const MISSING_FONT_RE = /The font "[^"]+" cannot be found/;

/** Whether xelatex's output, as pandoc passes it on, says a font the PDF asked for is not installed. */
export const namesMissingFont = (stderr: string): boolean => MISSING_FONT_RE.test(stderr.replace(CONTINUATION_RE, " "));
