import { describe, expect, test } from "bun:test";
import { addHeadingIds } from "../addHeadingIds";
import { closeVoidTags } from "../closeVoidTags";
import { duplicateAnchors } from "../duplicateAnchors";
import { normalizeThematicBreaks } from "../normalizeThematicBreaks";
import { outsideFences } from "../outsideFences";
import { scopeFootnotes } from "../scopeFootnotes";
import { setextToAtx } from "../setextToAtx";
import { shiftHeadings } from "../shiftHeadings";
import { startOnANewPage } from "../startOnANewPage";
import { topHeading } from "../topHeading";

const FENCE = "```";

describe("outsideFences", () => {
  test("transforms the lines outside fenced code and drops a line the transform nulls", () => {
    const text = ["a", FENCE, "a", FENCE, "a", "drop"].join("\n");
    expect(outsideFences(text, (bare) => (bare === "drop" ? null : bare.toUpperCase()))).toBe(
      ["A", FENCE, "a", FENCE, "A"].join("\n")
    );
  });
});

describe("shiftHeadings", () => {
  test("demotes ATX headings and leaves fenced code alone", () => {
    expect(shiftHeadings(["# One", "## Two", FENCE, "# not a heading", FENCE].join("\n"))).toBe(
      ["## One", "### Two", FENCE, "# not a heading", FENCE].join("\n")
    );
  });

  test("refuses to go past level 6", () => {
    expect(() => shiftHeadings("###### Deep")).toThrow("heading would exceed level 6");
  });
});

describe("setextToAtx", () => {
  test("rewrites a setext heading as ATX", () => {
    expect(setextToAtx("Title\n=====\n\nSub\n---\n\ntext")).toBe("# Title\n\n## Sub\n\ntext");
  });

  test("keeps a rule after a paragraph line that follows text without a blank line", () => {
    expect(setextToAtx("text\nmore\n---")).toBe("text\nmore\n---");
  });
});

describe("topHeading", () => {
  test("is the first level-1 heading outside fences, without closing hashes", () => {
    expect(topHeading([FENCE, "# code", FENCE, "## Two", "# One #"].join("\n"))).toBe("One");
  });

  test("is null without one", () => {
    expect(topHeading("## Only two")).toBeNull();
  });
});

describe("closeVoidTags", () => {
  test("closes void elements outside fences", () => {
    expect(closeVoidTags(["a<br>b <hr> <img src=x>", FENCE, "<br>", FENCE].join("\n"))).toBe(
      ["a<br/>b <hr/> <img src=x/>", FENCE, "<br>", FENCE].join("\n")
    );
  });
});

describe("scopeFootnotes", () => {
  test("prefixes labels outside fences and inline code", () => {
    expect(scopeFootnotes("see[^1] and `[^a]`\n[^1]: note", "doc")).toBe("see[^doc--1] and `[^a]`\n[^doc--1]: note");
  });
});

describe("normalizeThematicBreaks", () => {
  test("rewrites a dashed rule, not a fenced one", () => {
    expect(normalizeThematicBreaks(["---", FENCE, "---", FENCE].join("\n"))).toBe(
      ["***", FENCE, "---", FENCE].join("\n")
    );
  });
});

describe("addHeadingIds", () => {
  test("gives the level-1 heading the document anchor and namespaces the rest, numbering repeats", () => {
    expect(addHeadingIds(["# Book", "## Best Practices", "## Best Practices"].join("\n"), "book")).toBe(
      [
        "# Book {#book}",
        "## Best Practices {#book--best-practices}",
        "## Best Practices {#book--best-practices-1}",
      ].join("\n")
    );
  });
});

describe("startOnANewPage", () => {
  test("opens with a page break and marks the heading as the document", () => {
    expect(startOnANewPage("# Title {#title}\n\ntext")).toBe(
      `${FENCE}{=latex}\n\\clearpage\n${FENCE}\n\n# Title {#title .document}\n\ntext`
    );
  });
});

describe("duplicateAnchors", () => {
  test("lists a slug once, from its second use, by explicit id or by text", () => {
    expect(duplicateAnchors(["# A", "## Same", "## Same", "## Same", "# B {#a}", "# Other {#a}"].join("\n"))).toEqual([
      "same",
      "a",
    ]);
  });
});
