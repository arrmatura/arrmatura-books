import { describe, expect, spyOn, test } from "bun:test";
import { render, settle } from "../../cml/test/render";
import { DocsService } from "../DocsService";

const App = `<Component id="App">
  <DocsService Ref="docs" docUrl="/missing-docs/*" doc="a.md" />
  <p id="error">{@docs.error}</p>
</Component>`;

describe("DocsService", () => {
  test("a document that fails to load is logged and published as error", async () => {
    const failing = spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 404 }));
    const logError = spyOn(DocsService.prototype, "logError").mockImplementation((error) => error);
    await render([DocsService, App]);
    await settle();
    expect(document.getElementById("error")?.textContent).toContain("HTTP 404");
    expect(logError).toHaveBeenCalled();
    failing.mockRestore();
    logError.mockRestore();
  });
});
