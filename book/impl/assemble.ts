/**
 * Turn a site's markdown tree into one document.
 *
 * Reading order, titles, anchors and links: the part pandoc cannot do. Put the files
 * in reading order, demote their headings so a folder reads as a chapter, and turn
 * cross-document links into intra-document anchors so navigation still works when
 * many files become one.
 */

import * as path from "node:path";
import { addHeadingIds } from "../addHeadingIds";
import { closeVoidTags } from "../closeVoidTags";
import { LEFT_OUT_NAME_RE, NOT_CONTENT } from "../consts";
import type { Site } from "../context";
import { normalizeThematicBreaks } from "../normalizeThematicBreaks";
import { relativePosix } from "../relativePosix";
import { scopeFootnotes } from "../scopeFootnotes";
import { shiftHeadings } from "../shiftHeadings";
import { slugify } from "../slugify";
import { startOnANewPage } from "../startOnANewPage";
import type { Document } from "../types";

/**
 * One markdown document. A folder's index.md keeps its level, so it reads as the
 * chapter opener; its siblings are demoted under it. A root file is a chapter too:
 * the root index.md opens the book, the others close it.
 */
export function assemble(documents: Document[], site: Pick<Site, "docs" | "src">): string {
  const anchors = documentAnchors(documents);
  const chunks = documents.map(({ path: docPath, body }) => {
    const isChapterOpener = !docPath.includes("/") || docPath.endsWith("/index.md");
    let text = scopeFootnotes(closeVoidTags(normalizeThematicBreaks(body)), anchors[docPath]);
    text = addHeadingIds(rewriteLinks(text, docPath, anchors, site), anchors[docPath]);
    return isChapterOpener ? text : startOnANewPage(shiftHeadings(text));
  });
  return `${chunks.map((chunk) => chunk.replace(/\n+$/, "")).join("\n\n")}\n`;
}

/** True for a docs path the book leaves out on purpose: a top-level NOT_CONTENT file, or anything under a left-out name. */
const isLeftOut = (key: string): boolean =>
  NOT_CONTENT.has(key) || key.split("/").some((name) => LEFT_OUT_NAME_RE.test(name));

const LINK_RE = /(!?)\[([^\]]*)\]\(([^)\s]*)\)/g;

const EXTERNAL_PREFIXES = ["http://", "https://", "mailto:", "ftp://"];

/**
 * Rewrite one document's links for life inside a single assembled document.
 *
 * `source` is the document's path relative to the site's docs. A link to another
 * document becomes an anchor — its own if the link carried one, otherwise the target
 * document's title. A link to a file outside the docs (an image) becomes a path
 * relative to the content repo root, which is on pandoc's resource path.
 */
function rewriteLinks(
  text: string,
  source: string,
  anchors: Record<string, string>,
  site: Pick<Site, "docs" | "src">
): string {
  const sourceDir = path.dirname(path.join(site.docs, source));
  const own = () => {
    const anchor = anchors[source];
    if (anchor === undefined) throw new Error(`no anchor for ${source}`);
    return anchor;
  };
  return text.replace(LINK_RE, (whole, bang: string, label: string, target: string) => {
    if (!target || EXTERNAL_PREFIXES.some((prefix) => target.startsWith(prefix))) return whole;
    if (target.startsWith("#")) return `${bang}[${label}](#${own()}--${target.slice(1)})`;
    const hash = target.indexOf("#");
    const file = hash === -1 ? target : target.slice(0, hash);
    const anchor = hash === -1 ? "" : target.slice(hash + 1);
    const resolved = path.resolve(sourceDir, file);
    if (resolved.endsWith(".md") && resolved.startsWith(site.docs + path.sep)) {
      const key = relativePosix(site.docs, resolved);
      const targetAnchor = anchors[key];
      // Kept out of the book on purpose: keep the words, drop the link.
      if (targetAnchor === undefined && isLeftOut(key)) return label;
      if (targetAnchor === undefined) throw new Error(`${source} links to unknown document ${key}`);
      return anchor ? `${bang}[${label}](#${targetAnchor}--${anchor})` : `${bang}[${label}](#${targetAnchor})`;
    }
    const relative = relativePosix(site.src, resolved);
    if (relative.startsWith("..")) return whole;
    return `${bang}[${label}](${relative})`;
  });
}

/** One unique anchor per document, keyed by its path relative to the docs. */
function documentAnchors(documents: Document[]): Record<string, string> {
  const anchors: Record<string, string> = {};
  const taken = new Set<string>();
  for (const { path: docPath, title } of documents) {
    let candidate = slugify(title);
    if (taken.has(candidate)) candidate = `${slugify(docPath.split("/")[0])}--${candidate}`;
    for (let suffix = 2; taken.has(candidate); suffix++) candidate = `${candidate}-${suffix}`;
    anchors[docPath] = candidate;
    taken.add(candidate);
  }
  return anchors;
}
