import type { Glossary } from "./types";

/**
 * The definition of `text`: a term's own key wins over another term's label; among labels, the
 * earliest term wins. A book with no glossary (`null` in a template) has no definitions.
 */
export function glossaryDefinition(glossary: Glossary | null | undefined, text: string): string | undefined {
  if (!glossary) return undefined;
  const entry = Object.hasOwn(glossary, text)
    ? glossary[text]
    : Object.values(glossary).find(({ labels }) => labels.includes(text));
  return entry?.definition;
}
