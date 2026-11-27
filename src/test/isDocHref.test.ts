import { describe, expect, test } from "bun:test";
import { isDocHref } from "../impl/isDocHref";

describe("isDocHref", () => {
  test("a relative or rooted markdown path is a document, with or without an anchor", () => {
    expect(isDocHref("intro.md")).toBe(true);
    expect(isDocHref("../guide/setup.MD")).toBe(true);
    expect(isDocHref("/docs/a.md#usage")).toBe(true);
    expect(isDocHref("a.md?raw=1")).toBe(true);
  });

  test("a file, an anchor, a mail link or nothing is not", () => {
    expect(isDocHref("../files/x.pdf")).toBe(false);
    expect(isDocHref("notes.md.txt")).toBe(false);
    expect(isDocHref("x.pdf#a.md")).toBe(false);
    expect(isDocHref("#section")).toBe(false);
    expect(isDocHref("mailto:a.md")).toBe(false);
    expect(isDocHref("")).toBe(false);
    expect(isDocHref(undefined)).toBe(false);
  });
});
