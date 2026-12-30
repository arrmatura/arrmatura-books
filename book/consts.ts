// Files at the root of the docs that are about the repository rather than in the book:
// the content rulebook, and a hand-written index the rendered table of contents
// replaces. Every other root file is back matter — see inReadingOrder.
export const NOT_CONTENT = new Set(["CLAUDE.md", "INDEX.md"]);

/** A file or folder name the book leaves out on purpose: hidden (`.`) or private (`_`), such as `_references`. */
export const LEFT_OUT_NAME_RE = /^[._]/;

export const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

// Scale 2 where the diagrams get 3: the cover is A4 at 620x877 CSS pixels, so 2 gives
// 1240x1754, which is 150dpi on A4 — the full width of the 1240px cover image.
//
// And JPEG where the diagrams are PNG. The cover is mostly photograph, which is close
// to incompressible, so lossless is the wrong bargain: it multiplies the size for no
// visible gain, and xelatex embeds JPEG without re-encoding it. A diagram is flat line
// art and stays PNG, where lossless is cheap. Chrome picks the format from the
// extension and accepts only '.jpg' — '.jpeg' is refused outright.
export const RASTER_SCALE = 2;

export const RASTER_FORMAT = "jpg";

// Two measured facts shape how Chrome is called. It takes a singleton lock on its
// user-data directory, so pointing it at the default profile while the browser is
// open blocks until the browser quits — a build that hangs rather than fails; hence a
// throwaway profile. And given its own profile it writes the screenshot in about two
// and a half seconds and then keeps running rather than exiting, so what is waited on
// is the file settling, not the process. The timeout is only a backstop.
export const RASTER_TIMEOUT_MS = 60_000;

// A bare '---' in the book is a horizontal rule, never metadata.
// normalizeThematicBreaks removes the other readings; this removes the one it cannot.
export const PANDOC_READER = "markdown-yaml_metadata_block";

export const HEADING_RE = /^(#{1,6})(\s+\S.*)$/;

/**
 * The cover's size: A4 proportions in CSS pixels, doubled to 1240x1754 by RASTER_SCALE, which is 150dpi on A4.
 * Not larger: the cover image is 1240px wide, exactly this width, and a wider cover would only upscale it.
 */
export const COVER_WIDTH = 620;
export const COVER_HEIGHT = 877;
