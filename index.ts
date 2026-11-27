import { components as markdownComponents } from "arrmatura-markdown";
import { launchPlatformApp } from "arrmatura-web";
import { components as devopsComponents } from "arrmatura-web/hot";
import * as registry from "./registry";
import { glossaryDefinition } from "./src/glossary";
import { isDocHref } from "./src/impl/isDocHref";

export { launchPlatformApp } from "arrmatura-web";
export {
  buildTree,
  prettifyName,
  type SiteTreeEntry,
  type SiteTreeResponse,
  scopeSiteTree,
  type TreeNode,
} from "./src/siteTree";

export const components = [...markdownComponents, ...devopsComponents, ...Object.values(registry)];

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
  launchPlatformApp({
    components: [...components, customComponents],
    resources,
    functions: { glossaryDefinition, isDocHref },
  });
}

window.launchBook = launchBook;

if (window.autoLoad) {
  launchBook();
}
