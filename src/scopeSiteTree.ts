import { buildTree } from "./buildTree";
import type { SiteTreeResponse, TreeNode } from "./types";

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
