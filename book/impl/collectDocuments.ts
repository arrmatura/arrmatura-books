import * as fs from "node:fs";
import * as path from "node:path";
import { ORDER_PREFIX_RE } from "../../src/consts";
import { LEFT_OUT_NAME_RE, NOT_CONTENT } from "../consts";
import type { Site } from "../context";
import { errorMessage } from "../errorMessage";
import { setextToAtx } from "../setextToAtx";
import { splitFrontmatter } from "../splitFrontmatter";
import { topHeading } from "../topHeading";
import type { Document } from "../types";

/** Every document under the site's docs, in reading order. */
export function collectDocuments(site: Pick<Site, "docs">): Document[] {
  const paths = inReadingOrder(markdownFiles(site.docs).filter((docPath) => !NOT_CONTENT.has(docPath)));
  return paths.map((docPath) => {
    let split: ReturnType<typeof splitFrontmatter>;
    try {
      split = splitFrontmatter(fs.readFileSync(path.join(site.docs, docPath), "utf8"));
    } catch (error) {
      throw new Error(`${docPath}: ${errorMessage(error)}`, { cause: error });
    }
    const body = setextToAtx(split.body);
    const title = documentTitle(docPath, frontmatterTitle(split.frontmatter), body);
    return { path: docPath, title, body: ensureTitleHeading(title, body) };
  });
}

const TITLE_RE = /^title:[ \t]*(.+?)[ \t]*$/m;

/**
 * The `title:` of a frontmatter block, unquoted. Tolerant: no block, or a block with no
 * title, gives null and leaves the caller to find one — see documentTitle.
 */
function frontmatterTitle(frontmatter: string | null): string | null {
  const title = TITLE_RE.exec(frontmatter ?? "");
  return title ? title[1].replace(/^(["'])(.*)\1$/, "$2") : null;
}

/**
 * A title from a file name: `02-system-design.md` -> `System design`.
 *
 * The numeric prefix encodes reading order, not meaning, so it is dropped; and an
 * index.md is named for its folder, since "Index" says nothing.
 */
function titleFromName(docPath: string): string {
  const parts = docPath.replace(/\.md$/i, "").split("/");
  let stem = parts.pop() ?? "";
  if (stem.toLowerCase() === "index" && parts.length) stem = parts.pop() ?? stem;
  const words =
    stem
      .replace(ORDER_PREFIX_RE, "")
      .split(/[-_\s]+/)
      .filter(Boolean)
      .join(" ") || stem;
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The frontmatter title, else the first level-1 heading, else one made from the file name. */
function documentTitle(docPath: string, title: string | null, body: string): string {
  return title ?? topHeading(body) ?? titleFromName(docPath);
}

/**
 * Open the body with `# title` unless it already has a level-1 heading.
 *
 * A knowledge base may keep the title in the frontmatter alone. The builder needs it
 * in the body: the level-1 heading is the document's anchor, and for a chapter opener
 * it is the \chapter itself.
 */
function ensureTitleHeading(title: string, body: string): string {
  return topHeading(body) !== null ? body : `# ${title}\n\n${body}`;
}

/**
 * The root index.md, then folders in order, each led by its index.md, then any other root
 * file (quotations, a translations table) as a closing chapter.
 */
function inReadingOrder(paths: string[]): string[] {
  const key = (docPath: string): [number, string, string] => {
    const parts = docPath.split("/");
    if (docPath === "index.md") return [0, "", ""];
    if (parts.length === 1) return [2, parts[0], ""];
    return [1, parts[0], parts[1] === "index.md" ? "" : parts[1]];
  };
  const compare = (a: [number, string, string], b: [number, string, string]) => {
    for (let i = 0; i < 3; i++) {
      if (a[i] < b[i]) return -1;
      if (a[i] > b[i]) return 1;
    }
    return 0;
  };
  return [...paths].sort((a, b) => compare(key(a), key(b)));
}

/** Every *.md under `dir`, as posix paths relative to it; a name starting with `.` or `_` is skipped. */
function markdownFiles(dir: string, prefix = ""): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (LEFT_OUT_NAME_RE.test(entry.name)) continue;
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...markdownFiles(path.join(dir, entry.name), relative));
    else if (entry.name.endsWith(".md")) files.push(relative);
  }
  return files;
}
