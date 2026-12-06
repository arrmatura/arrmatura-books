import { WebClientService } from "arrmatura-web/core";
import { ancestorDirIds } from "./impl/ancestorDirIds";
import { cached } from "./impl/cached";
import { roadmapDiagram } from "./impl/roadmapDiagram";
import { scopeSiteTree } from "./scopeSiteTree";
import type { SiteTreeResponse, TreeNode } from "./types";

/**
 * Loads a book's jsDelivr package listing (`indexUrl`, narrowed to `scope`) into a site tree,
 * and tells which of its folders hold the currently open document (`docId`).
 */
export class BookIndexTreeService extends WebClientService {
  /** Id of the currently open document, whose folders `openPath` lists. */
  docId = "";
  /** Directory of the index this instance serves, as a path from the package root;
   * dropped from the node ids, so `"docs"` makes them docs-root-relative. */
  scope = "";
  /** Read state by document id, `@treeState.data`: a folder whose `index.md` is read collapses in the roadmap. */
  read: Record<string, boolean> | null = null;
  /** Top-level nodes of the scoped site tree. */
  nodes: TreeNode[] = [];
  constructor() {
    super();
    // Cached by the tree's and read state's content: a fresh diagram on every get would recompile it on every render.
    this.__defineCalculatedProperties({ "roadmap(nodes,read)": roadmapDiagram });
  }

  /** Loads the tree; a failure is logged and shown as `error`. */
  set indexUrl(url: string) {
    if (!url) return;
    this.track(async () => {
      const index = await cached(url, () => this.fetchJson<SiteTreeResponse>(url));
      return { nodes: scopeSiteTree(index, this.scope) };
    });
  }

  /**
   * Ids of the directories holding the current document, as `{ id: true }` — what a
   * tree consults to keep the path to the open document expanded, so that a document
   * reached from outside the tree (a deep link, a cross-document link, a reload) is
   * revealed rather than hidden inside collapsed folders. Recomputed on every `docId`
   * change, since `up()` clears the calculated-property cache.
   */
  getOpenPath(): Record<string, boolean> {
    return ancestorDirIds(this.docId);
  }
}
