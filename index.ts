import { components as markdownComponents } from "arrmatura-markdown";
import { launchPlatformApp } from "arrmatura-web";
import { initHotReload } from "arrmatura-web/hot";
import * as registry from "./registry";
import { glossaryDefinition } from "./src/glossaryDefinition";
import { isDocHref } from "./src/isDocHref";

export { launchPlatformApp } from "arrmatura-web";
export type { SiteTreeEntry, SiteTreeResponse, TreeNode } from "./src";
export { buildTree, docIdOf, prettifyName, scopeSiteTree } from "./src";

export const components = [...markdownComponents, ...Object.values(registry)];

/** What a book page passes: its own components (CML sources, classes), and every other key as a resource `R.<key>`. */
type BookOptions = { components?: unknown; [resource: string]: unknown };

declare global {
  interface Window {
    /** Set by this module, for a page that launches the book from an inline script. */
    launchBook: typeof launchBook;
    /** Set by the page before this module loads: launch at once, with no options. */
    autoLoad?: boolean;
  }
}

export function launchBook({ components: customComponents = [], ...resources }: BookOptions = {}) {
  initHotReload(
    launchPlatformApp({
      components: [...components, customComponents],
      resources,
      functions: { glossaryDefinition, isDocHref },
    })
  );
}

window.launchBook = launchBook;

if (window.autoLoad) {
  launchBook();
}
