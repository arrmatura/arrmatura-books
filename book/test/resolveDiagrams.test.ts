import { describe, expect, test } from "bun:test";
import { resolveDiagrams } from "../impl/resolveDiagrams";

describe("resolveDiagrams", () => {
  test("returns a document without svg fences as it is, and renders nothing", async () => {
    const markdown = "# Title\n\n```ts\nconst a = 1;\n```\n";

    expect(await resolveDiagrams(markdown)).toEqual({ markdown, diagrams: 0, rendered: 0 });
  });
});
