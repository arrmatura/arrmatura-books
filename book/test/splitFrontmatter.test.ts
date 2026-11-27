import { describe, expect, test } from "bun:test";
import { splitFrontmatter } from "../impl/splitFrontmatter";

describe("splitFrontmatter", () => {
  test("the block's YAML and the body after it, leading blank lines dropped", () => {
    expect(splitFrontmatter("---\ntitle: A\n---\n\n# Body\n")).toEqual({ frontmatter: "title: A\n", body: "# Body\n" });
  });

  test("a byte-order mark and CRLF line endings do not hide the block", () => {
    expect(splitFrontmatter("﻿---\r\ntitle: A\r\n---\r\nBody\r\n")).toEqual({
      frontmatter: "title: A\n",
      body: "Body\n",
    });
  });

  test("an empty block is a block", () => {
    expect(splitFrontmatter("---\n---\nBody")).toEqual({ frontmatter: "", body: "Body" });
  });

  test("no block: all body; an unterminated one throws", () => {
    expect(splitFrontmatter("# Body\n---\n")).toEqual({ frontmatter: null, body: "# Body\n---\n" });
    expect(() => splitFrontmatter("---\ntitle: A\n")).toThrow("unterminated frontmatter");
  });
});
