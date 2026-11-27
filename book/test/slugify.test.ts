import { describe, expect, test } from "bun:test";
import { slugify } from "../impl/slugify";

describe("slugify", () => {
  test("a link in a heading keeps only its text, as GitHub's anchor does", () => {
    expect(slugify("See [RFC](https://x.org) notes")).toBe("see-rfc-notes");
  });

  test("emphasis and code marks go; a dropped character leaves its spaces", () => {
    expect(slugify(" **Bold** `code` ")).toBe("bold-code");
    expect(slugify("Violations & Smells")).toBe("violations--smells");
  });

  test("letters and digits of any script stay", () => {
    expect(slugify("Één 2 Straße")).toBe("één-2-straße");
  });
});
