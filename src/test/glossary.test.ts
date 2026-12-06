import { describe, expect, test } from "bun:test";
import { glossaryDefinition } from "../glossaryDefinition";
import type { Glossary } from "../types";

const glossary: Glossary = {
  Team: { labels: ["team", "teams"], definition: "people who work together" },
  Squad: { labels: ["team"], definition: "a small team" },
  team: { labels: [], definition: "the lower-case term" },
};

describe("glossaryDefinition", () => {
  test("a term's own key wins over another term's label", () => {
    expect(glossaryDefinition(glossary, "team")).toBe("the lower-case term");
  });

  test("a label finds its term", () => {
    expect(glossaryDefinition(glossary, "teams")).toBe("people who work together");
  });

  test("among labels, the earliest term wins", () => {
    const { team: _, ...labelsOnly } = glossary;
    expect(glossaryDefinition(labelsOnly, "team")).toBe("people who work together");
  });

  test("unknown text, an inherited key included, has no definition", () => {
    expect(glossaryDefinition(glossary, "Tribe")).toBeUndefined();
    expect(glossaryDefinition(glossary, "toString")).toBeUndefined();
  });
});
