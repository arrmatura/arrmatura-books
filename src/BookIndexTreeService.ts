import { WebClientService } from "arrmatura-web/core";
import { cached } from "./sessionCache";
import { ancestorDirIds, type SiteTreeResponse, scopeSiteTree, type TreeNode } from "./siteTree";

/**
 * Loads a book's jsDelivr package listing (`indexUrl`, narrowed to `scope`) into a site tree,
 * and tells which of its folders hold the currently open document (`docId`).
 */
export class BookIndexTreeService extends WebClientService {
  loading = false;
  error = "";
  /** Id of the currently open document, whose folders `openPath` lists. */
  docId = "";
  /** Directory of the index this instance serves, as a path from the package root;
   * dropped from the node ids, so `"docs"` makes them docs-root-relative. */
  scope = "";
  /** Top-level nodes of the scoped site tree. */
  nodes: TreeNode[] = [];

  set indexUrl(url: string) {
    if (!url) return;
    this.up({ loading: true, error: "" });
    cached(url, () => this.fetchJson<SiteTreeResponse>(url))
      .then((data) => ({ nodes: scopeSiteTree(data, this.scope) }))
      .catch((err) => ({ error: String(err) }))
      .then((patch) => {
        this.up({ ...patch, loading: false });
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
