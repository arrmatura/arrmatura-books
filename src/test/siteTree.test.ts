import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { buildTree } from "../buildTree";
import { docIdOf } from "../docIdOf";
import { ancestorDirIds } from "../impl/ancestorDirIds";
import { prettifyName } from "../prettifyName";
import { scopeSiteTree } from "../scopeSiteTree";
import type { SiteTreeEntry } from "../types";

const file = (name: string): SiteTreeEntry => ({ type: "file", name });
const dir = (name: string, files: SiteTreeEntry[]): SiteTreeEntry => ({ type: "directory", name, files });

describe("prettifyName", () => {
  test("drops a numeric order prefix and its separator", () => {
    expect(prettifyName("01-intro.md")).toBe("Intro");
    expect(prettifyName("7_milieu_and_leisure.md")).toBe("Milieu and leisure");
  });

  test("keeps a leading letter that is not an order prefix", () => {
    expect(prettifyName("x-ray.md")).toBe("X ray");
    expect(prettifyName("a1-notes")).toBe("A1 notes");
  });

  test("names a path by its last segment, without the extension", () => {
    expect(prettifyName("grammar/05-verbs.md")).toBe("Verbs");
  });

  test("falls back to the bare name when nothing is left", () => {
    expect(prettifyName("01-.md")).toBe("01-");
  });
});

describe("buildTree", () => {
  test("puts directories first, then files, each alphabetical", () => {
    const nodes = buildTree([file("b.md"), dir("z", []), file("a.md"), dir("c", [])]);
    expect(nodes.map((node) => node.id)).toEqual(["c", "z", "a.md", "b.md"]);
  });

  test("hides bookkeeping files, drafts and dotfiles", () => {
    const nodes = buildTree([file("CLAUDE.md"), file("INDEX.md"), file("_draft.md"), file(".nojekyll"), file("a.md")]);
    expect(nodes.map((node) => node.id)).toEqual(["a.md"]);
  });

  test("hoists a folder's index.md onto the folder as its doc", () => {
    const [folder] = buildTree([dir("01-basics", [file("index.md"), file("02-words.md")])]);
    expect(folder).toEqual({
      id: "01-basics",
      name: "Basics",
      type: "dir",
      path: "01-basics",
      doc: "01-basics/index.md",
      nodes: [{ id: "01-basics/02-words.md", name: "Words", type: "file", path: "01-basics/02-words.md" }],
    });
  });

  test("leaves doc unset for a folder without index.md", () => {
    const [folder] = buildTree([dir("notes", [file("a.md")])]);
    expect(folder?.doc).toBeUndefined();
  });
});

describe("scopeSiteTree", () => {
  const listing = { files: [dir("docs", [dir("grammar", [file("a.md")])]), file("README.md")] };

  afterEach(() => {
    mock.restore();
  });

  test("an empty scope serves the whole listing", () => {
    expect(scopeSiteTree(listing, "").map((node) => node.id)).toEqual(["docs", "README.md"]);
  });

  test("drops the scope from the node ids", () => {
    const [grammar] = scopeSiteTree(listing, "docs");
    expect(grammar?.nodes?.[0]?.id).toBe("grammar/a.md");
    expect(scopeSiteTree(listing, "docs/grammar/").map((node) => node.id)).toEqual(["a.md"]);
  });

  test("a scope naming no directory yields an empty tree and a warning", () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    expect(scopeSiteTree(listing, "missing")).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe("ancestorDirIds", () => {
  test("lists every directory prefix of a document id", () => {
    expect(ancestorDirIds("a/b/c.md")).toEqual({ a: true, "a/b": true });
  });

  test("a root-level document has none", () => {
    expect(ancestorDirIds("c.md")).toEqual({});
  });
});

describe("docIdOf", () => {
  test("a file opens itself, a directory its hoisted index.md", () => {
    expect(docIdOf({ id: "a.md", name: "A", type: "file", path: "a.md" })).toBe("a.md");
    expect(docIdOf({ id: "d", name: "D", type: "dir", path: "d", doc: "d/index.md" })).toBe("d/index.md");
    expect(docIdOf({ id: "e", name: "E", type: "dir", path: "e" })).toBeUndefined();
  });
});
