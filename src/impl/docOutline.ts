import { unescapeText } from "arrmatura-markdown";
import type { XmlNode } from "ultimus";

/** One H2 or H3 section of a document: an entry of its outline. */
export type OutlineItem = {
  /** The section key: its DOM id and its key in the open and read state. */
  id: string;
  title: string;
  /** H2 only: its H3 sections, in reading order. */
  children?: OutlineItem[];
  /** H3 only: the key of its H2. */
  parent?: string;
};

const isSection = (node: XmlNode) => node.tag?.startsWith("MDSection") ?? false;
const isTitle = (node: XmlNode) => node.attrs?.Slot === "title";

const textOf = (node: XmlNode): string =>
  unescapeText(node.text ?? node.attrs?.text) + (node.nodes ?? []).map(textOf).join("");

const item = (section: XmlNode, extra: Partial<OutlineItem> = {}): OutlineItem => {
  const title = section.nodes?.find(isTitle);
  return { id: unescapeText(section.attrs?.key), title: title ? textOf(title).trim() : "", ...extra };
};

/**
 * The H2 sections of a rendered document, each with its H3 sections, in reading order.
 * Looks through the H1 section, not into lists, quotes or definitions.
 */
export const docOutline = (nodes: XmlNode[] = []): OutlineItem[] =>
  nodes.filter(isSection).flatMap((section) => {
    const level = Number(section.attrs?.level);
    if (level === 1) return docOutline(section.nodes);
    if (level !== 2) return [];
    const key = unescapeText(section.attrs?.key);
    const children = (section.nodes ?? [])
      .filter((n) => isSection(n) && Number(n.attrs?.level) === 3)
      .map((n) => item(n, { parent: key }));
    return [item(section, { children })];
  });
