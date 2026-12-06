import { describe, expect, spyOn, test } from "bun:test";
import * as path from "node:path";
import { COVER_COLORS } from "../context";
import { buildCover } from "../impl/buildCover";

describe("buildCover", () => {
  test("gives no cover, with a warning, when the cover photo is missing", async () => {
    const warn = spyOn(console, "error").mockImplementation(() => undefined);
    const build = path.join(import.meta.dir, "no-build");
    const site = {
      name: "book",
      src: import.meta.dir,
      docs: import.meta.dir,
      build,
      metadata: { title: "Book" },
      coverPhoto: path.join(import.meta.dir, "no-such-cover.png"),
      coverColors: COVER_COLORS,
    };

    expect(await buildCover(site)).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain("the book has no cover");
    warn.mockRestore();
  });
});
