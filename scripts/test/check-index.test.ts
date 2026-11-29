import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const SCRIPT = join(import.meta.dir, "../check-index.ts");
const root = mkdtempSync(join(tmpdir(), "check-index-"));

const page = (title: string, description: string) => `---\ntitle: ${title}\ndescription: ${description}\n---\nBody\n`;

/** Runs the check over a docs tree of `files` (path -> text): its exit code and what it printed. */
function check(files: Record<string, string>) {
  const dir = mkdtempSync(join(root, "docs-"));
  const paths = Object.keys(files).map((name) => join(dir, name));
  for (const [name, text] of Object.entries(files)) {
    const path = join(dir, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  const result = spawnSync(process.execPath, [SCRIPT, ...paths], { encoding: "utf8" });
  return { status: result.status, output: result.stdout };
}

describe("check-index", () => {
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  test("an index that lists every page by its title and description passes", () => {
    const files = {
      "index.md": "- [One](a/one.md) — The first",
      "a/index.md": "- [One](one.md) — The first",
      "a/one.md": page('"One"', '"The first"'),
    };
    expect(check(files).status).toBe(0);
  });

  test("a deeper page is listed by a link to the index of its folder", () => {
    const files = {
      "index.md": "See the [chapter](a/index.md).",
      "a/index.md": "Read [the page](one.md) first.",
      "a/one.md": page("One", "The first"),
    };
    expect(check(files).status).toBe(0);
  });

  test("a page no index links is reported by each index above it", () => {
    const files = { "index.md": "Nothing", "a/index.md": "Nothing", "a/one.md": page("One", "The first") };
    const { status, output } = check(files);
    expect(status).toBe(1);
    expect(output).toContain("a/index.md: does not list one.md");
    expect(output).toContain("index.md: does not list a/one.md");
  });

  test("a page in a deeper `_` folder is listed only by the index inside that folder", () => {
    const files = { "index.md": "Nothing", "_refs/index.md": "Nothing", "_refs/one.md": page("One", "The first") };
    const { status, output } = check(files);
    expect(status).toBe(1);
    expect(output).toContain("_refs/index.md: does not list one.md");
    expect(output).toContain("1 issue(s)");
  });

  test("an entry with a stale title or description is reported", () => {
    const files = { "index.md": "- [Old](one.md) — Old words", "one.md": page("One", "The first") };
    const { status, output } = check(files);
    expect(status).toBe(1);
    expect(output).toContain("index.md:1: 'Old' is not the title of one.md: 'One'");
    expect(output).toContain("index.md:1: the summary of one.md is not its description: 'The first'");
  });

  test("a quoted description is compared without its quotes and escapes", () => {
    const files = { "index.md": '- [One](one.md) — Why "luck" works', "one.md": page("One", '"Why \\"luck\\" works"') };
    expect(check(files).status).toBe(0);
  });

  test("an entry inside a code fence, or to a missing page, is not checked", () => {
    const files = {
      "index.md": "```\n- [Old](one.md) — Old\n```\n- [Gone](gone.md) — Gone\n[one](one.md)",
      "one.md": page("One", "The first"),
    };
    expect(check(files).status).toBe(0);
  });
});
