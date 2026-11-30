import { layoutDiagram } from "arrmatura-markdown";
import type { XmlNode } from "ultimus";
import type { TreeNode } from "../siteTree";

// Grid columns: the folder spine in the middle, two of docs each side, an inner and an outer one.
const SPINE = 2;
/** Five columns of the diagram's 200 px cells: the panel keeps them all, so the spine stays centred. */
const WIDTH_PX = 1000;
const SIDES = {
  left: { inner: 1, outer: 0, toward: "left", back: "right" },
  right: { inner: 3, outer: 4, toward: "right", back: "left" },
};
/** The rainbow the folders run through, as oklch hues: red to violet. */
const FIRST_HUE = 25;
const LAST_HUE = 300;

type Attrs = Record<string, string | number | boolean>;

const element = (tag: string, attrs: Attrs): XmlNode => ({
  tag,
  id: String(attrs.key ?? `${attrs.from}>${attrs.to}`),
  attrs,
});

/** A doc node; a folder, `main`, is bigger and bolder, and as narrow as its name. */
const node = (key: string, label: string, col: number, row: number, main = false) =>
  element("Node", { key, col, row, label, shape: "round", ...(main ? { strong: true, fit: true } : {}) });

const edge = (from: string, to: string, fromSide: string, toSide: string, dashed: boolean) =>
  element("Edge", { from, to, fromSide, toSide, arrow: "none", tone: "info", ...(dashed ? { dashed } : {}) });

/** A node's key, unique in the tree: the document it opens, a folder's `index.md`, else the folder's own id. */
const keyOf = (item: TreeNode): string => (item.type === "file" ? item.id : (item.doc ?? item.id));

/** The hue of the folder at `index` of `count`: the rainbow spread evenly over them all. */
const hueOf = (index: number, count: number): number =>
  Math.round(count > 1 ? FIRST_HUE + ((LAST_HUE - FIRST_HUE) * index) / (count - 1) : FIRST_HUE);

const withHue = (item: XmlNode, hue: number | undefined): XmlNode =>
  hue === undefined ? item : { ...item, attrs: { ...item.attrs, hue } };

// Each compiled tag gains the `.Roadmap` suffix: `SVG.Panel.Roadmap`, `SVG.Group.Roadmap` and `SVG.Node.Roadmap`
// are the kit's own, and `SVG.Edge.Roadmap`, with no override, falls back to `SVG.Edge`.
const retag = (item: XmlNode): XmlNode => ({ ...item, tag: `${item.tag}.Roadmap`, nodes: item.nodes?.map(retag) });

/**
 * The roadmap of a book as one compiled `SVG.Panel.Roadmap` tree: its top-level entries, the folders, down a
 * spine, each bigger and bolder than a doc, as narrow as its name, and level with its first doc. A folder's
 * docs sit on one side of it, the left for the 1st, 3rd… unread folder, the right for the 2nd, 4th…, in a snake: by
 * turns in the inner and the outer column, each half a row below the one before, joined in reading order by a
 * dotted line from the folder, on a panel of their own. Each folder and its panel take a `hue` of the rainbow.
 * As the sides alternate, a folder sits a row below the one before, and only as low as the docs above it on
 * its own side need. A folder whose `index.md` is marked as `read` collapses: no docs, panel or dotted line,
 * and no side, so it sits right below the folder before, and the next folder takes the side it would have.
 * `BookIndexTreeService.roadmap` caches it.
 */
export function roadmapDiagram(tree: TreeNode[] | null, read: Record<string, boolean> | null = null): XmlNode[] {
  const folders = tree ?? [];
  const elements: XmlNode[] = [];
  // The hue of each folder node by key, and of each panel in the order they are drawn.
  const nodeHues = new Map<string, number>();
  const panelHues: number[] = [];
  // The row below the last folder, and below the last doc on each side.
  let next = 0;
  const free = { left: 0, right: 0 };
  // Unread folders so far: they alone take turns at the sides.
  let unread = 0;
  let previous = "";
  for (const [index, folder] of folders.entries()) {
    const key = keyOf(folder);
    const collapsed = !!(folder.doc && read?.[folder.doc]);
    const docs = collapsed ? [] : (folder.nodes ?? []);
    const side = unread % 2 ? "right" : "left";
    const row = collapsed ? next : Math.max(next, free[side]);
    if (!collapsed) unread++;
    const hue = hueOf(index, folders.length);
    nodeHues.set(key, hue);
    // The folder sits level with its first doc; the rest snake down below it, doc i at i/2 rows down.
    elements.push(node(key, folder.name, SPINE, row, true));
    if (previous) elements.push(edge(previous, key, "bottom", "top", false));
    const { inner, outer, toward, back } = SIDES[side];
    if (docs.length) {
      // The panel behind a folder's docs: its inner column, and the outer one once a second doc reaches it.
      const wide = docs.length > 1;
      const col = wide ? Math.min(inner, outer) : inner;
      const rowspan = (docs.length + 1) / 2;
      elements.push(element("Group", { key: `${key}#docs`, col, row, colspan: wide ? 2 : 1, rowspan }));
      panelHues.push(hue);
    }
    let last = key;
    docs.forEach((doc, i) => {
      const docKey = keyOf(doc);
      const isInner = i % 2 === 0;
      elements.push(node(docKey, doc.name, isInner ? inner : outer, row + i / 2));
      // Outward into an inner doc, from the folder or an outer one; outward again into an outer doc.
      const [fromSide, toSide] = isInner && i > 0 ? [back, toward] : [toward, back];
      elements.push(edge(last, docKey, fromSide, toSide, true));
      last = docKey;
    });
    next = row + 1;
    if (docs.length) free[side] = row + (docs.length + 1) / 2;
    previous = key;
  }
  if (!elements.length) return [];
  const [panel] = layoutDiagram([{ tag: "Panel", id: "roadmap", nodes: elements }]).nodes;
  // The layout keeps no attribute of its own: hues go onto the compiled folders and panels, in source order.
  let group = 0;
  const nodes = panel.nodes?.map((item) =>
    item.tag === "SVG.Group" ? withHue(item, panelHues[group++]) : withHue(item, nodeHues.get(String(item.attrs?.key)))
  );
  // The layout sizes a panel to the columns in use: one side with no outer doc would pull the spine off centre.
  const [x, y, , h] = String(panel.attrs?.viewBox).split(" ");
  const attrs = { ...panel.attrs, width: WIDTH_PX, viewBox: `${x} ${y} ${WIDTH_PX} ${h}` };
  return [retag({ ...panel, attrs, nodes })];
}
