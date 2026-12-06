import { prettifyName } from "./prettifyName";
import type { SiteTreeEntry, TreeNode } from "./types";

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
