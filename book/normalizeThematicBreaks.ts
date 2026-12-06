import { outsideFences } from "./outsideFences";

/**
 * Rewrite '---' rules as '***'.
 *
 * A bare dashed line is ambiguous in pandoc's markdown: a YAML metadata block, a
 * setext heading underline, or a multiline-table delimiter. Read as the last of
 * those it swallows every following heading into table cells, silently and with a
 * zero exit code. '***' is only ever a horizontal rule.
 */
export function normalizeThematicBreaks(text: string): string {
  return outsideFences(text, (bare) => (THEMATIC_BREAK_RE.test(bare) ? "***" : bare));
}

const THEMATIC_BREAK_RE = /^ {0,3}-{3,}[ \t]*$/;
