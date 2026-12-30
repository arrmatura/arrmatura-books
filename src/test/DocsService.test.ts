import { describe, expect, spyOn, test } from "bun:test";
import type { XmlNode } from "ultimus";
import { render, settle } from "#cml/test/render.ts";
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

  test("a document's frontmatter and links are constants, never compiled", async () => {
    const page = '---\ntitle: "{@docs.docUrl}"\nRef: other\n---\n[x](<https://x.io/{@docs.docUrl}>)';
    const served = spyOn(globalThis, "fetch").mockResolvedValue(new Response(page));
    const up = spyOn(DocsService.prototype, "up");
    const Page = `<Component id="App"><DocsService Ref="docs" docUrl="/live-docs/*" doc="b.md" /></Component>`;
    await render([DocsService, Page]);
    await settle();
    const [document] = up.mock.calls.flatMap(([delta]) => (delta as { nodes?: XmlNode[] })?.nodes ?? []);
    const [paragraph] = document?.nodes ?? [];
    expect(document?.attrs).toEqual({ title: "'{@docs.docUrl}'" });
    expect(paragraph?.nodes?.[0]?.attrs?.href).toBe("'https://x.io/{@docs.docUrl}'");
    up.mockRestore();
    served.mockRestore();
  });
});
