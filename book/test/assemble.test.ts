import { afterAll, describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { assemble } from "../impl/assemble";
import { collectDocuments } from "../impl/collectDocuments";

const src = fs.mkdtempSync(path.join(os.tmpdir(), "book-assemble-"));
const docs = path.join(src, "docs");
const files: Record<string, string> = {
  "index.md": "# Start\n\nSee [the guide](guide/index.md) and [a part](guide/02-part.md#deep).\n",
  "guide/index.md": "---\ntitle: The guide\n---\nBody\n",
  "guide/02-part.md": "Plain text\n",
  "guide/01-first.md": "First\n=====\n\ntext\n",
  "_hidden/skip.md": "# skipped\n",
  "CLAUDE.md": "# rules\n",
  "notes.md": "# Notes\n",
};
for (const [name, text] of Object.entries(files)) {
  fs.mkdirSync(path.dirname(path.join(docs, name)), { recursive: true });
  fs.writeFileSync(path.join(docs, name), text);
}
afterAll(() => fs.rmSync(src, { recursive: true, force: true }));

describe("collectDocuments", () => {
  const documents = collectDocuments({ docs });

  test("prefers the frontmatter title to the first heading", () => {
    const own = path.join(src, "own");
    fs.mkdirSync(own);
    fs.writeFileSync(path.join(own, "page.md"), "---\ntitle: Front\n---\n# Heading\n");
    expect(collectDocuments({ docs: own })[0]?.title).toBe("Front");
  });

  test("lists the root index, then each folder led by its index, then the other root files", () => {
    expect(documents.map(({ path: docPath }) => docPath)).toEqual([
      "index.md",
      "guide/index.md",
      "guide/01-first.md",
      "guide/02-part.md",
      "notes.md",
    ]);
  });

  test("leaves out hidden folders and the rulebook", () => {
    expect(documents.some(({ path: docPath }) => docPath.includes("_hidden") || docPath === "CLAUDE.md")).toBe(false);
  });

  test("takes a title from the frontmatter, a heading or the file name, and opens the body with it", () => {
    const byPath = Object.fromEntries(documents.map((document) => [document.path, document]));
    expect(byPath["guide/index.md"].title).toBe("The guide");
    expect(byPath["guide/01-first.md"].title).toBe("First");
    expect(byPath["guide/02-part.md"].title).toBe("Part");
    expect(byPath["guide/02-part.md"].body).toBe("# Part\n\nPlain text\n");
    expect(byPath["guide/01-first.md"].body).toBe("# First\n\ntext\n");
  });
});

describe("assemble", () => {
  const text = assemble(collectDocuments({ docs }), { docs, src });

  test("gives every document an anchor and turns links between documents into anchors", () => {
    expect(text).toContain("# Start {#start}");
    expect(text).toContain("[the guide](#the-guide)");
    expect(text).toContain("[a part](#part--deep)");
  });

  test("demotes a chapter's pages under its opener and starts each on a new page", () => {
    expect(text).toContain("## First {#first .document}");
    expect(text).toContain("\\clearpage");
  });

  test("refuses a link to a document that is not in the book", () => {
    const documents = [{ path: "index.md", title: "Start", body: "# Start\n\n[gone](missing.md)\n" }];
    expect(() => assemble(documents, { docs, src })).toThrow("links to unknown document missing.md");
  });
});
