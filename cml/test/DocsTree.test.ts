import { describe, expect, spyOn, test } from "bun:test";
import { WebClientService } from "arrmatura-web/core";
import { BookIndexTreeService } from "../../src/BookIndexTreeService";
import { atomicCml, cmlOf, render, settle } from "./render";

/** The open document `DocsTree` reads as `@docs.doc`. */
class DocsStub extends WebClientService {
  doc = "index.md";
}

/** The persisted folder state `DocsTree` reads as `@treeState.data`. */
class TreeStateStub extends WebClientService {
  data = {};
}

const App = `<Component id="App">
  <DocsStub Ref="docs" />
  <TreeStateStub Ref="treeState" />
  <DocsTree />
</Component>`;

const components = [
  ...atomicCml(),
  cmlOf("doctree/DocsTree.xml"),
  cmlOf("doctree/DocsTree.Dir.xml"),
  cmlOf("doctree/DocsTree.File.xml"),
  BookIndexTreeService,
  DocsStub,
  TreeStateStub,
  App,
];

describe("DocsTree", () => {
  test("an index that fails to load is logged and shown, not a blank sidebar", async () => {
    const failing = spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 404 }));
    const logError = spyOn(BookIndexTreeService.prototype, "logError").mockImplementation((error) => error);
    await render(components, { book: { indexUrl: "/missing-index.json", scope: "docs" } });
    await settle();
    expect(document.querySelector("[role='alert']")?.textContent).toContain("HTTP 404");
    expect(logError).toHaveBeenCalled();
    failing.mockRestore();
    logError.mockRestore();
  });
});
