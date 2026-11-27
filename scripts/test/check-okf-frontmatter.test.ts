import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRIPT = join(import.meta.dir, "../check-okf-frontmatter.ts");
const dir = mkdtempSync(join(tmpdir(), "check-okf-"));

/** Runs the check over one file holding `text`: its exit code and what it printed. */
function check(text: string) {
  const file = join(dir, "doc.md");
  writeFileSync(file, text);
  const result = spawnSync(process.execPath, [SCRIPT, file], { encoding: "utf8" });
  return { status: result.status, output: result.stdout };
}

const VALID = [
  "---",
  "type: Guide",
  "title: A guide",
  "description: What it is",
  "tags: [one, two]",
  "---",
  "",
  "Body",
];

describe("check-okf-frontmatter", () => {
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test("valid frontmatter passes", () => {
    expect(check(VALID.join("\n")).status).toBe(0);
  });

  test("valid frontmatter with a byte-order mark and CRLF line endings passes too", () => {
    expect(check(`﻿${VALID.join("\r\n")}`).status).toBe(0);
  });

  test("an H1 is found past a fence that holds a shorter one", () => {
    const text = [...VALID, "````", "```", "# Sample", "```", "````", "# Title"].join("\n");
    expect(check(text).output).toContain("H1 'Title' found");
  });

  test("an unterminated block is reported, not thrown", () => {
    const { status, output } = check("---\ntitle: A\n");
    expect(status).toBe(1);
    expect(output).toContain("unterminated frontmatter");
  });
});
