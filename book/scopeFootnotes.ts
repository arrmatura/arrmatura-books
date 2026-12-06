import { outsideFences } from "./outsideFences";

/**
 * Prefix every footnote label with `prefix`, so `[^1]` becomes `[^prefix--1]`,
 * outside fenced blocks and inline code.
 *
 * Each document numbers its own notes from 1. Assembled into one, the labels collide
 * and pandoc gives every `[^1]` the first `[^1]:` it met: the wrong citation, with
 * only a warning. Code is skipped: `[^a-z]` there is a regex, not a note.
 */
export function scopeFootnotes(text: string, prefix: string): string {
  return outsideFences(text, (bare) =>
    bare
      .split(INLINE_CODE_RE)
      .map((part, i) => (i % 2 ? part : part.replace(FOOTNOTE_RE, `[^${prefix}--$1]`)))
      .join("")
  );
}

const FOOTNOTE_RE = /\[\^([^\]\s^[]+)\]/g;

const INLINE_CODE_RE = /(`+[^`]*`+)/;
