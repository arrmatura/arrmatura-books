import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRIPT = join(import.meta.dir, "../check-terms.ts");
const root = mkdtempSync(join(tmpdir(), "check-terms-"));

/** Writes `files` (name -> text) into a fresh folder: its path and the paths of the files. */
function tree(files: Record<string, string>) {
  const dir = mkdtempSync(join(root, "docs-"));
  mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  return { dir, paths: Object.keys(files).map((name) => join(dir, name)) };
}

/** Runs the check over `files`, with `extra` arguments: its exit code and what it printed. */
function check(files: Record<string, string>, extra: string[] = []) {
  const result = spawnSync(process.execPath, [SCRIPT, ...tree(files).paths, ...extra], { encoding: "utf8" });
  return { status: result.status, output: result.stdout };
}

const SPACE = "Space *(Prastora)*\n: a list of (sets =: **`Axes`**).\n\n```aton\nSpace<K> := { S -> S }\n```\n";

describe("check-terms", () => {
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  test("a term no page defines fails, with its file and line", () => {
    const { status, output } = check({ "a.md": `${SPACE}\nA \`Zzmissing\` here.\n` });
    expect(status).toBe(1);
    expect(output).toContain("a.md:8: `Zzmissing` is defined on no page");
    expect(output).toContain("1 term error(s)");
  });

  test("an entry, a bold code span, a table lead and a list lead each define a term", () => {
    const text = `${SPACE}\n| **Root** | no in |\n- **Leaf** — no out\n\nA \`Space\`, its \`Axes\`, a \`Root\`, a \`Leaf\`.\n`;
    expect(check({ "a.md": text }).status).toBe(0);
  });

  test("other forms of a defined term pass: number, irregular plural, joined words", () => {
    const text = `${SPACE}\nPartial order / PO\n: a law.\n\nLeaf\n: a node.\n\n\`Spaces\`, an \`Axis\`, \`PartialOrder\`, \`PO\`, \`Leaves\`.\n`;
    expect(check({ "a.md": text }).status).toBe(0);
  });

  test("a formula parameter is defined on its own page only", () => {
    const own = "```aton\n⊆ <Hover> { Sub -> Hover.Sub }\n```\n\nPassing through `Hover`.\n";
    expect(check({ "a.md": own }).status).toBe(0);
    expect(check({ "a.md": own, "b.md": "Not `Hover` here.\n" }).output).toContain("b.md:1:");
  });

  test("`--also` reads another book for definitions, not for references", () => {
    const other = tree({ "x.md": `${SPACE}\nA \`Zzmissing\` there.\n` });
    expect(check({ "a.md": "A `Space` here.\n" }, ["--also", other.dir]).status).toBe(0);
  });

  test("a term two entries define fails, on one page, on two, or across `--also`", () => {
    expect(check({ "a.md": `${SPACE}\n${SPACE}` }).output).toContain("`Space` is defined twice: ");
    expect(check({ "a.md": SPACE, "b.md": SPACE }).status).toBe(1);
    const other = tree({ "x.md": SPACE });
    expect(check({ "a.md": SPACE }, ["--also", other.dir]).output).toContain("`Space` is defined twice: ");
    expect(check({ "a.md": "A `Space` here.\n" }, ["--also", tree({ "x.md": SPACE, "y.md": SPACE }).dir]).status).toBe(
      0
    );
  });

  test("variables, symbols and formula lines are not terms", () => {
    expect(check({ "a.md": "`Z`, `DOM`, `A ⊆ B`, `non-intersecting`.\n\n```aton\nZzmissing\n```\n" }).status).toBe(0);
  });
});
