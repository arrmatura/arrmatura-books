import { ORDER_PREFIX_RE } from "./consts";

/**
 * One node of a jsDelivr package listing fetched with `?structure=tree` — already a
 * tree, so `name` is a single path segment and a directory carries its children:
 * `https://data.jsdelivr.com/v1/packages/gh/<owner>/<repo>@<version>?structure=tree`
 */
export interface SiteTreeEntry {
  type: "file" | "directory";
  name: string;
  /** Directories only. */
  files?: SiteTreeEntry[];
}

export interface SiteTreeResponse {
  files?: SiteTreeEntry[];
}

export interface TreeNode {
  id: string;
  name: string;
  type: "dir" | "file";
  path: string;
  nodes?: TreeNode[];
  /** Directories only: id of the `index.md` this folder stands for, hoisted out of `nodes`. */
  doc?: string;
}

const INDEX_FILE = "index.md";

/**
 * Entries the tree never shows: agent and generator bookkeeping, anything a `_` marks
 * as a draft, and the dotfiles jsDelivr lists alongside the content.
 */
const HIDDEN = new Set(["CLAUDE.md", "INDEX.md", INDEX_FILE]);
const isHidden = (name: string) => HIDDEN.has(name) || name[0] === "_" || name[0] === ".";

/** Directories first, then files, each alphabetical — jsDelivr returns neither ordered. */
const byKind = (a: SiteTreeEntry, b: SiteTreeEntry) =>
  (a.type === "directory" ? "0" : "1")
    .concat(a.name)
    .localeCompare((b.type === "directory" ? "0" : "1").concat(b.name));

/**
 * Whether a listing entry is a folder's own `index.md`. Read off the raw entries, since
 * `isHidden` drops it from the children: the folder node itself opens it, as `doc`.
 */
const isIndexDoc = (entry: SiteTreeEntry) => entry.type === "file" && entry.name === INDEX_FILE;

/**
 * Ids of every directory containing `docId` — the nodes a tree has to have open for
 * that document to be reachable. Node ids are paths, so the ancestors are the path
 * prefixes at each `/` boundary; a root-level document has none.
 */
export function ancestorDirIds(docId: string): Record<string, boolean> {
  const dirs = (docId ?? "").split("/").slice(0, -1);
  return Object.fromEntries(dirs.map((_, i) => [dirs.slice(0, i + 1).join("/"), true]));
}

/** The document a node opens: a file's own id, or a directory's hoisted `index.md`. */
export function docIdOf(node: TreeNode): string | undefined {
  return node.type === "dir" ? node.doc : node.id;
}

/** The name the tree shows for a file or folder: its order prefix and extension dropped, `-` and `_` read as spaces. */
export function prettifyName(path: string): string {
  const tail = path.split("/").pop() ?? path;
  const [base] = tail.split(".");
  const cleaned = base.replace(ORDER_PREFIX_RE, "").replaceAll(/[_-]/g, " ");
  if (!cleaned) return base;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Turns one level of the listing into tree nodes, recursing into the directories.
 * Node ids are paths built from `parentPath` down, so they stay relative to whatever
 * level the walk started at — the scope root, not the package root.
 */
export function buildTree(entries: SiteTreeEntry[], parentPath = ""): TreeNode[] {
  return (entries ?? [])
    .filter((entry) => !isHidden(entry.name))
    .sort(byKind)
    .map((entry) => {
      const path = parentPath ? `${parentPath}/${entry.name}` : entry.name;
      const node: TreeNode = {
        id: path,
        name: prettifyName(entry.name),
        type: entry.type === "directory" ? "dir" : "file",
        path,
      };
      if (entry.type === "directory") {
        node.nodes = buildTree(entry.files ?? [], path);
        if (entry.files?.some(isIndexDoc)) node.doc = `${path}/${INDEX_FILE}`;
      }
      return node;
    });
}

/**
 * Narrows the listing to one directory and builds the tree under it. `scope` is a
 * `/`-separated path from the package root (`"docs"`), and it is dropped from the
 * node ids rather than carried in them. An empty scope serves the whole package; a
 * scope naming no directory yields an empty tree.
 */
export function scopeSiteTree(data: SiteTreeResponse, scope: string): TreeNode[] {
  let files = data?.files ?? [];
  for (const segment of (scope ?? "").split("/").filter(Boolean)) {
    const dir = files.find((entry) => entry.type === "directory" && entry.name === segment);
    if (!dir) {
      console.warn(`Site tree: no "${scope}" directory in the index`);
      return [];
    }
    files = dir.files ?? [];
  }
  return buildTree(files);
}
