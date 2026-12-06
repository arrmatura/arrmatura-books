import { describe, expect, test } from "bun:test";
import { fencedLines } from "../fencedLines";
import { shiftHeadings } from "../shiftHeadings";
import { topHeading } from "../topHeading";

const lines = (text: string) => text.split("\n");

describe("fencedLines", () => {
  test("a fence and the code inside it are fenced, the prose around it is not", () => {
    expect(fencedLines(lines("# A\n```\n# code\n```\n# B"))).toEqual([false, true, true, true, false]);
  });

  test("a shorter marker or one of the other character is code, not a close", () => {
    expect(fencedLines(lines("````\n```\n~~~\n````\n# B"))).toEqual([true, true, true, true, false]);
  });

  test("a marker with an info string opens, but never closes", () => {
    expect(fencedLines(lines("```md\n```js\n```\n# B"))).toEqual([true, true, true, false]);
  });

  test("a marker indented four spaces is not a fence; an unclosed fence runs to the end", () => {
    expect(fencedLines(lines("    ```\n# A\n```\n# code"))).toEqual([false, false, true, true]);
  });
});

describe("the book's transforms read fences the same way", () => {
  test("a heading inside a fence that holds a shorter fence is left alone", () => {
    const text = "````md\n```\n# Sample\n```\n````\n# Real";
    expect(shiftHeadings(text)).toBe("````md\n```\n# Sample\n```\n````\n## Real");
    expect(topHeading(text)).toBe("Real");
  });
});
