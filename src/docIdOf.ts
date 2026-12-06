import type { TreeNode } from "./types";

/** The document a node opens: a file's own id, or a directory's hoisted `index.md`. */
export function docIdOf(node: TreeNode): string | undefined {
  return node.type === "dir" ? node.doc : node.id;
}
