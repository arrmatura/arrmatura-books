import { describe, expect, test } from "bun:test";
import { markdownToNodes } from "arrmatura-markdown";
import { docOutline } from "../impl/docOutline";

const MD = `# Book

Intro.

## Start \`here\`

Lead.

### One
### Two
### Three

## Next {x}

> ## Quoted
`;

describe("docOutline", () => {
  const outline = docOutline(markdownToNodes(MD, "Book", "a.md"));

  test("lists the H2 sections inside the H1, not one nested in a quote", () => {
    expect(outline.map((s) => s.title)).toEqual(["Start here", "Next {x}"]);
  });

  test("an H2 holds its H3 sections, each pointing back at it", () => {
    const [start] = outline;
    expect(start.children?.map((s) => [s.title, s.parent])).toEqual([
      ["One", start.id],
      ["Two", start.id],
      ["Three", start.id],
    ]);
  });

  test("an item's id is its section key", () => {
    expect(outline[0].id).toStartWith("section-a.md+");
  });
});
