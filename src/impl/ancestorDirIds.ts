/**
 * Ids of every directory containing `docId` — the nodes a tree has to have open for
 * that document to be reachable. Node ids are paths, so the ancestors are the path
 * prefixes at each `/` boundary; a root-level document has none.
 */
export function ancestorDirIds(docId: string): Record<string, boolean> {
  const dirs = (docId ?? "").split("/").slice(0, -1);
  return Object.fromEntries(dirs.map((_, i) => [dirs.slice(0, i + 1).join("/"), true]));
}
