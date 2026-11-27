import { describe, expect, test } from "bun:test";
import { namesMissingFont } from "../impl/namesMissingFont";

// What pandoc 3 printed for `-V mainfont=NoSuchFontXyz` under TeX Live 2024, trimmed.
const MISSING_FONT = `Error producing PDF.
! Package fontspec Error: 
(fontspec)                The font "NoSuchFontXyz" cannot be found; this may
(fontspec)                be but usually is not a fontspec bug.`;

describe("namesMissingFont", () => {
  test("a fontspec error for a font that is not installed", () => {
    expect(namesMissingFont(MISSING_FONT)).toBe(true);
  });

  test("the same message wrapped inside the font name or the phrase", () => {
    const wrapped = `! Package fontspec Error: The font "Times New
(fontspec)                Roman" cannot be
(fontspec)                found.`;
    expect(namesMissingFont(wrapped)).toBe(true);
  });

  test("any other failure is not", () => {
    expect(namesMissingFont("Error producing PDF.\n! Undefined control sequence.\nl.42 \\foo")).toBe(false);
    expect(namesMissingFont("")).toBe(false);
  });
});
