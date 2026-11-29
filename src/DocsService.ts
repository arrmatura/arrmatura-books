import { markdownToNodes, parseFrontmatter } from "arrmatura-markdown";
import { WebClientService } from "arrmatura-web/core";
import type { XmlNode } from "ultimus";
import { docOutline, type OutlineItem } from "./impl/docOutline";
import { cached } from "./sessionCache";

/**
 * Loads the currently selected document of a markdown docs corpus (`doc`, resolved
 * through `docUrl`). The site tree it belongs to is `BookIndexTreeService`'s.
 *
 * Apps subclass this to add their own state; the kit registers it as-is.
 */
export class DocsService extends WebClientService {
  loading = false;
  error = "";
  docUrl = "/docs/*";
  #doc: string = "";
  #text: string = "";
  prefix: string = "Book";
  declare progress: Record<string, boolean>;
  declare opened: Record<string, boolean>;
  declare expandedAll: boolean;
  /** How the book shows: the tree beside the open document, or the roadmap of the tree. */
  declare view: "classic" | "roadmap";
  outline: OutlineItem[] = [];
  /** The document the roadmap's dialog shows; empty when it is closed. */
  focused = "";

  constructor() {
    super();

    this.__defineStoredProperty("progress", (v) => v ?? {});
    this.__defineStoredProperty("opened", (v) => v ?? {});
    this.__defineStoredProperty("expandedAll", (v) => v ?? false);
    this.__defineStoredProperty("view", (v) => v ?? "classic");
  }

  toggleView() {
    this.up({ view: this.view === "roadmap" ? "classic" : "roadmap", focused: "" });
  }

  /** Shows a document in the roadmap's dialog; an empty id closes it. */
  focus(id: string) {
    this.up({ focused: id });
  }

  /** Opens a section, and its H2 when it is an H3, then scrolls it to the top of the view. */
  reveal(key: string, parent?: string) {
    this.up({ opened: { ...this.opened, [key]: true, ...(parent ? { [parent]: true } : {}) } });
    requestAnimationFrame(() => document.getElementById(key)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  toggleProgress(id: string) {
    const current = this.progress[id] ?? false;
    this.up({ progress: { ...this.progress, [id]: !current } });
  }

  toggleOpened(id: string) {
    const current = this.opened[id] || this.expandedAll || false;
    this.up({ opened: { ...this.opened, [id]: !current }, ...(current ? { expandedAll: false } : {}) });
  }

  expandAll() {
    this.up({ expandedAll: true });
  }

  collapseAll() {
    this.up({
      expandedAll: false,
      ...(!this.expandedAll ? { opened: {} } : {}),
    });
  }

  get text() {
    return this.#text;
  }

  set text(text: string) {
    this.#text = text;
    this._load(this.#text);
  }

  private _load(text: string) {
    if (!text) {
      this.up({ nodes: null, outline: [] });
      return;
    }
    try {
      const { attrs, body } = parseFrontmatter(text);
      const mdKey = this.doc;
      const document: XmlNode = {
        tag: this.prefix ? `MDDocument.${this.prefix}` : "MDDocument",
        id: mdKey,
        attrs: attrs as XmlNode["attrs"],
        nodes: markdownToNodes(body, this.prefix || "MD", mdKey),
      };
      this.up({ mdKey, attrs, nodes: [document], outline: docOutline(document.nodes) });
    } catch (err) {
      this.logError(err);
      this.up({ error: String(err), nodes: null });
    }
  }

  get doc() {
    return this.#doc;
  }

  set doc(id: string) {
    if (!id) return;
    this.#doc = id;

    const url = this.docUrl.replace("*", id);

    this.up({ loading: true, error: "", doc: id });

    cached(url, () => this.fetch(url))
      .then((text) => ({ text }))
      .catch((err) => {
        this.logError(err);
        return { error: String(err), text: "" };
      })
      .then((patch) => {
        // prevent race-condition
        if (this.doc !== id) return;

        this.up({ ...patch, loading: false });
      });
  }
}
