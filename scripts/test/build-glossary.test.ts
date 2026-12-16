import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Glossary } from "../../src/types";

const SCRIPT = join(import.meta.dir, "../build-glossary.ts");
const root = mkdtempSync(join(tmpdir(), "build-glossary-"));

/** Builds the glossary of one page holding `text`, in a fresh folder: the glossary it wrote. */
function build(text: string): Glossary {
  const dir = mkdtempSync(join(root, "book-"));
  mkdirSync(join(dir, "www"));
  writeFileSync(join(dir, "a.md"), text);
  spawnSync(process.execPath, [SCRIPT, "a.md"], { cwd: dir, encoding: "utf8" });
  return JSON.parse(readFileSync(join(dir, "www/glossary.json"), "utf8"));
}

describe("build-glossary", () => {
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  test("an `A (B)` term is found by each name and number a page writes", () => {
    const text = "Identity Provider (IdP)\n: who signs you in\n\nAn `IdP`, many `Identity Providers`.\n";
    expect(build(text)["Identity Provider (IdP)"].labels).toEqual(["Identity Providers", "IdP"]);
  });

  test("an italic gloss, an escaped star and a type parameter do not hide the term's name", () => {
    const text = [
      "Set *(Sito)*\n: a collection\n",
      "Axiom *(Padvalina\\*)*\n: a starting claim\n",
      "Array<X>\n: a list\n",
      "A `Set`, two `Sets`, an `Axiom`, an `Array`.\n",
    ].join("\n");
    const labels = Object.fromEntries(Object.entries(build(text)).map(([term, entry]) => [term, entry.labels]));
    expect(labels).toEqual({
      "Set *(Sito)*": ["Set", "Sets"],
      "Axiom *(Padvalina\\*)*": ["Axiom"],
      "Array<X>": ["Array"],
    });
  });
});
