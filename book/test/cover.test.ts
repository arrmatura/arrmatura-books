import { describe, expect, test } from "bun:test";
import { coverSvg } from "../impl/coverSvg";
import { wrap } from "../impl/wrap";

describe("wrap", () => {
  test("fills each line greedily up to the width", () => {
    expect(wrap("the quick brown fox jumps", 10)).toEqual(["the quick", "brown fox", "jumps"]);
  });

  test("collapses runs of whitespace", () => {
    expect(wrap("  one \n two  ", 20)).toEqual(["one two"]);
  });

  test("splits a word longer than the width, filling the current line first", () => {
    expect(wrap("abcdefghij", 4)).toEqual(["abcd", "efgh", "ij"]);
    expect(wrap("ab cdefgh", 4)).toEqual(["ab c", "defg", "h"]);
  });

  test("empty text has no lines", () => {
    expect(wrap("", 10)).toEqual([]);
  });
});

describe("coverSvg", () => {
  const svg = (title: string, subtitle = "", author = "") => coverSvg(title, subtitle, author, "data:,", 1);

  test("escapes markup in the text it prints", () => {
    const markup = svg("Tom & Jerry", "<b>bold</b>", "A > B");
    expect(markup).toContain(">Tom &amp; Jerry</text>");
    expect(markup).toContain(">&lt;b&gt;bold&lt;/b&gt;</text>");
    expect(markup).toContain(">A &gt; B</text>");
  });

  test("escapes a double quote in the title it puts into an attribute", () => {
    expect(svg('The "Good" Parts')).toContain('aria-label="The &quot;Good&quot; Parts"');
  });

  test("prints one text line per wrapped title line, and the author in capitals", () => {
    const markup = svg("Introduction to Software Engineering", "", "Ada Lovelace");
    expect(markup.match(/class="title"/g)).toHaveLength(3);
    expect(markup).toContain(">ADA LOVELACE</text>");
  });
});
