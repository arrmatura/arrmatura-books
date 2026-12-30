import { describe, expect, test } from "bun:test";
import { unescapeText } from "arrmatura-markdown";
import type { XmlNode } from "ultimus";
import { roadmapDiagram } from "../impl/roadmapDiagram";
import type { TreeNode } from "../types";

const doc = (id: string): TreeNode => ({ id, name: id, type: "file", path: id });
const TREE: TreeNode[] = [
  {
    id: "01-a",
    name: "A",
    type: "dir",
    path: "01-a",
    doc: "01-a/index.md",
    nodes: [doc("01-a/1.md"), doc("01-a/2.md"), doc("01-a/3.md")],
  },
  { id: "02-b", name: "B", type: "dir", path: "02-b", nodes: [doc("02-b/1.md")] },
];

const [panel] = roadmapDiagram(TREE);
const tagged = (tag: string) => (panel.nodes ?? []).filter((n: XmlNode) => n.tag === tag);

describe("roadmapDiagram", () => {
  test("a folder sits below the docs above it on its own side", () => {
    const docs = (dir: string, count: number) => Array.from({ length: count }, (_, i) => doc(`${dir}/${i}.md`));
    const folder = (id: string, nodes: TreeNode[]): TreeNode => ({ id, name: id, type: "dir", path: id, nodes });
    const [tall] = roadmapDiagram([folder("a", docs("a", 5)), folder("b", docs("b", 1)), folder("c", docs("c", 1))]);
    const top = (key: string) => Number(tall.nodes?.find((n) => unescapeText(n.attrs?.key) === key)?.attrs?.ly);
    // A's five docs reach three rows down; B, on the other side, is one row down, so C waits for A's docs.
    expect(top("c") - top("a")).toBe(3 * 88);
  });

  test("compiles one panel under the Roadmap suffix, its edges falling back to SVG.Edge", () => {
    expect(panel.tag).toBe("SVG.Panel.Roadmap");
    // Spine A → B, and one link per doc: A → 1 → 2 → 3, B → 1.
    expect(tagged("SVG.Edge.Roadmap")).toHaveLength(5);
  });

  test("a folder is keyed by its index.md, else its own id; a doc by its id", () => {
    expect(tagged("SVG.Node.Roadmap").map((n) => unescapeText(n.attrs?.key))).toEqual([
      "01-a/index.md",
      "01-a/1.md",
      "01-a/2.md",
      "01-a/3.md",
      "02-b",
      "02-b/1.md",
    ]);
  });

  test("a folder's docs snake down its side, half a row apart: A's on the left, B's on the right", () => {
    const attrsOf = (key: string) =>
      tagged("SVG.Node.Roadmap").find((n) => unescapeText(n.attrs?.key) === key)?.attrs ?? {};
    const docs = ["01-a/1.md", "01-a/2.md", "01-a/3.md", "02-b/1.md"];
    // Inner, outer, inner by turns.
    expect(docs.map((key) => Math.floor(Number(attrsOf(key).lx) / 200))).toEqual([1, 0, 1, 3]);
    const top = (key: string) => Number(attrsOf(key).ly);
    expect([top("01-a/2.md") - top("01-a/1.md"), top("01-a/3.md") - top("01-a/2.md")]).toEqual([44, 44]);
    // All 5 columns, though B uses no outer one, × 2 rows of 200 × 88: B starts beside A's docs.
    expect(panel.attrs?.viewBox).toBe("0 0 1000 176");
  });

  test("a folder sits a row below the one before, beside its docs on the other side", () => {
    const top = (key: string) =>
      Number(tagged("SVG.Node.Roadmap").find((n) => unescapeText(n.attrs?.key) === key)?.attrs?.ly);
    expect(top("02-b") - top("01-a/index.md")).toBe(88);
  });

  test("a folder is bigger, as narrow as its name, centred on the spine, level with its first doc", () => {
    const attrsOf = (key: string) =>
      tagged("SVG.Node.Roadmap").find((n) => unescapeText(n.attrs?.key) === key)?.attrs ?? {};
    const folder = attrsOf("01-a/index.md");
    const middle = ({ ly, lh }: Record<string, unknown>) => Number(ly) + Number(lh) / 2;
    expect(Number(folder.lw)).toBeLessThan(100);
    expect(Number(folder.lx) + Number(folder.lw) / 2).toBe(500);
    expect(middle(folder)).toBe(middle(attrsOf("01-a/1.md")));
    // Bigger and bolder than a doc.
    expect(folder.strong).toBe(true);
    expect(Number(folder.lh)).toBeGreaterThan(Number(attrsOf("01-a/1.md").lh));
  });

  test("a folder's docs lie on a panel of their own, as wide and tall as they reach", () => {
    const groups = tagged("SVG.Group.Roadmap");
    // A: three docs over two columns and two rows; B: one doc, one cell.
    expect(groups).toHaveLength(2);
    expect(String(groups[0]?.attrs?.outline)).toStartWith("M16 6");
    expect(String(groups[1]?.attrs?.outline)).toStartWith("M616 94");
  });

  test("folders run through the rainbow, red to violet; a panel takes its folder's hue, a doc none", () => {
    const hueOf = (key: string) =>
      tagged("SVG.Node.Roadmap").find((n) => unescapeText(n.attrs?.key) === key)?.attrs?.hue;
    expect([hueOf("01-a/index.md"), hueOf("02-b"), hueOf("01-a/1.md")]).toEqual([25, 300, undefined]);
    expect(tagged("SVG.Group.Roadmap").map((g) => g.attrs?.hue)).toEqual([25, 300]);
  });

  test("a folder whose index.md is read collapses: no docs, panel or links, and the next folder moves up", () => {
    const [collapsed] = roadmapDiagram(TREE, { "01-a/index.md": true });
    const of = (tag: string) => (collapsed.nodes ?? []).filter((n: XmlNode) => n.tag === tag);
    expect(of("SVG.Node.Roadmap").map((n) => unescapeText(n.attrs?.key))).toEqual([
      "01-a/index.md",
      "02-b",
      "02-b/1.md",
    ]);
    expect(of("SVG.Group.Roadmap").map((g) => g.attrs?.hue)).toEqual([300]);
    // Spine A → B, and B → 1.
    expect(of("SVG.Edge.Roadmap")).toHaveLength(2);
    expect(collapsed.attrs?.viewBox).toBe("0 0 1000 176");
  });

  test("a read folder takes no side: the next folder takes its side, right below it", () => {
    const three: TreeNode[] = [
      {
        id: "00-z",
        name: "Z",
        type: "dir",
        path: "00-z",
        nodes: [doc("00-z/1.md"), doc("00-z/2.md"), doc("00-z/3.md")],
      },
      ...TREE,
    ];
    const [laid] = roadmapDiagram(three, { "01-a/index.md": true });
    const attrsOf = (key: string) => laid.nodes?.find((n: XmlNode) => unescapeText(n.attrs?.key) === key)?.attrs ?? {};
    const top = (key: string) => Number(attrsOf(key).ly);
    // Z's docs on the left; A, read, sits a row below Z, though Z's docs reach lower.
    expect(top("01-a/index.md") - top("00-z")).toBe(88);
    // B takes the right, A's turn, beside Z's docs: a row below A.
    expect(Math.floor(Number(attrsOf("02-b/1.md").lx) / 200)).toBe(3);
    expect(top("02-b") - top("01-a/index.md")).toBe(88);
  });

  test("a folder with no index.md never collapses: its own id is the sidebar's open state, not read state", () => {
    const [same] = roadmapDiagram(TREE, { "02-b": true });
    expect(same).toEqual(panel);
  });

  test("nothing to draw with no tree", () => {
    expect(roadmapDiagram(null)).toEqual([]);
  });
});
