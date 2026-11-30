import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { WebClientService } from "arrmatura-web/core";
import { BookIndexTreeService } from "../../src/BookIndexTreeService";
import { isDocHref } from "../../src/isDocHref";
import { atomicCml, cmlOf, render, settle } from "./render";

/** The open and focused document the roadmap reads as `@docs`. */
class DocsStub extends WebClientService {
  doc = "index.md";
  focused = "";
  focus(id: string) {
    this.up({ focused: id });
  }
}

/** The sidebar tree's open and read state, `@treeState`. */
class TreeStateStub extends WebClientService {
  static current: TreeStateStub;
  data: Record<string, boolean> = {};
  __init() {
    TreeStateStub.current = this;
  }
  assign(key: string, value: boolean) {
    this.up({ data: { ...this.data, [key]: value } });
  }
}

/** The page path a doc node navigates to, `@browser`. */
class BrowserStub extends WebClientService {
  path = "";
  goto(path: string) {
    this.up({ path: path.slice(1) });
  }
}

const App = `<Component id="App">
  <DocsStub Ref="docs" />
  <TreeStateStub Ref="treeState" />
  <BrowserStub Ref="browser" />
  <div id="docHeader"></div>
  <BookRoadmap />
</Component>`;

const SVG_EDGE = join(import.meta.dir, "../../node_modules/arrmatura-markdown/cml/SVG.Edge.xml");

const components = [
  ...atomicCml(),
  readFileSync(SVG_EDGE, "utf8"),
  cmlOf("roadmap/BookRoadmap.xml"),
  cmlOf("roadmap/SVG.Panel.Roadmap.xml"),
  cmlOf("roadmap/SVG.Group.Roadmap.xml"),
  cmlOf("roadmap/SVG.Node.Roadmap.xml"),
  BookIndexTreeService,
  DocsStub,
  TreeStateStub,
  BrowserStub,
  App,
];

const INDEX = {
  files: [
    {
      type: "directory",
      name: "docs",
      files: [
        {
          type: "directory",
          name: "01-basics",
          files: [
            { type: "file", name: "index.md" },
            { type: "file", name: "01-words.md" },
            { type: "file", name: "02-rules.md" },
          ],
        },
        { type: "directory", name: "02-more", files: [{ type: "file", name: "01-tips.md" }] },
      ],
    },
  ],
};

const buttonNamed = (text: string) =>
  Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.includes(text)) as HTMLElement | undefined;

describe("BookRoadmap", () => {
  let fetching: ReturnType<typeof spyOn>;
  beforeAll(async () => {
    fetching = spyOn(globalThis, "fetch").mockResolvedValue(Response.json(INDEX));
    await render(components, {
      app: { name: "Book" },
      book: { indexUrl: "/roadmap-index.json", scope: "docs" },
      functions: { isDocHref },
    });
    await settle();
  });
  afterAll(() => fetching.mockRestore());

  test("draws every folder expanded, with its docs, and the book's name in the app header", () => {
    expect(buttonNamed("Basics")).toBeDefined();
    expect(buttonNamed("Words")).toBeDefined();
    expect(buttonNamed("Rules")).toBeDefined();
    expect(document.getElementById("docHeader")?.textContent).toContain("Book");
  });

  test("a click on a doc opens it in the dialog", async () => {
    buttonNamed("Rules")?.click();
    await settle();
    expect(document.querySelector("[role='dialog']")).not.toBeNull();
  });

  test("a folder with no index.md stays bright while the sidebar holds it open", async () => {
    TreeStateStub.current.assign("02-more", true);
    await settle();
    const more = Array.from(document.querySelectorAll("svg g")).find((g) => g.textContent?.trim() === "More");
    expect(more?.querySelector("path")?.getAttribute("class")).not.toContain("fill-base-300");
  });

  test("a folder marked as read collapses, its docs gone", async () => {
    buttonNamed("Basics")?.click();
    await settle();
    buttonNamed("Mark as read")?.click();
    await settle();
    expect(buttonNamed("Basics")).toBeDefined();
    expect(buttonNamed("Words")).toBeUndefined();
    expect(buttonNamed("Rules")).toBeUndefined();
  });
});
