/**
 * One node of a jsDelivr package listing fetched with `?structure=tree` — already a
 * tree, so `name` is a single path segment and a directory carries its children:
 * `https://data.jsdelivr.com/v1/packages/gh/<owner>/<repo>@<version>?structure=tree`
 */
export type SiteTreeEntry = {
  type: "file" | "directory";
  name: string;
  /** Directories only. */
  files?: SiteTreeEntry[];
};

export type SiteTreeResponse = {
  files?: SiteTreeEntry[];
};

export type TreeNode = {
  id: string;
  name: string;
  type: "dir" | "file";
  path: string;
  nodes?: TreeNode[];
  /** Directories only: id of the `index.md` this folder stands for, hoisted out of `nodes`. */
  doc?: string;
};

/** A book's terms, each keyed as written, with every other spelling a page may use for it. */
export type Glossary = Record<string, { labels: string[]; definition: string }>;
