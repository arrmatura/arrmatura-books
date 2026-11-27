/// <reference types="node" />
// Validates OKF v0.2 frontmatter on a content repo's docs (see its CLAUDE.md). Run in the content
// repo, as its `npm run check:frontmatter`:
//
//   git ls-files 'docs/*.md' | xargs bun ../../libs/arrmatura-books/scripts/check-okf-frontmatter.ts

import { readFileSync } from "node:fs";
import { errorMessage } from "../book/impl/errorMessage";
import { fencedLines } from "../book/impl/fencedLines";
import { splitFrontmatter } from "../book/impl/splitFrontmatter";
import { splitLines } from "./utils/splitLines";

const REQUIRED_FIELDS = ["type", "title", "description", "tags"];
const BANNED_FIELDS = ["sources", "generated", "verified", "status"];
const TAG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** The top-level `key: value` fields of a frontmatter block, comments and blank lines skipped. */
function parseFields(frontmatter: string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const line of splitLines(frontmatter)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    fields[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  return fields;
}

/** The first level-1 heading in `body` outside a code fence, or null. */
function findH1(body: string): string | null {
  const lines = splitLines(body);
  const fenced = fencedLines(lines);
  const h1 = lines.find((line, index) => !fenced[index] && line.startsWith("# "));
  return h1 === undefined ? null : h1.slice(2).trim();
}

function checkFile(path: string): string[] {
  let split: ReturnType<typeof splitFrontmatter>;
  try {
    split = splitFrontmatter(readFileSync(path, "utf8"));
  } catch (error) {
    return [`${path}: ${errorMessage(error)}`];
  }
  const { frontmatter, body } = split;
  if (frontmatter === null) return [`${path}: missing OKF frontmatter block (must start with '---' ... '---')`];

  const fields = parseFields(frontmatter);
  const errors: string[] = [];

  for (const field of REQUIRED_FIELDS) {
    if (!fields[field]) errors.push(`${path}: missing required field '${field}'`);
  }

  if (fields.type && fields.type !== "Guide") errors.push(`${path}: 'type' must be 'Guide', got '${fields.type}'`);

  const description = fields.description ?? "";
  const length = [...description].length;
  if (length > 140) errors.push(`${path}: 'description' is ${length} chars, keep under ~140`);

  const tagsRaw = fields.tags ?? "";
  if (tagsRaw) {
    if (!(tagsRaw.startsWith("[") && tagsRaw.endsWith("]"))) {
      errors.push(`${path}: 'tags' must be a bracketed list, got '${tagsRaw}'`);
    } else {
      const tags = tagsRaw
        .slice(1, -1)
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);
      if (!tags.length) errors.push(`${path}: 'tags' list is empty`);
      for (const tag of tags) {
        if (!TAG_RE.test(tag)) errors.push(`${path}: tag '${tag}' must be lowercase, kebab-or-single-word`);
      }
    }
  }

  for (const field of BANNED_FIELDS) {
    if (field in fields) errors.push(`${path}: OKF optional field '${field}' is not used in this repo`);
  }

  const title = fields.title ?? "";
  if (title && "\"'".includes(title[0])) {
    errors.push(`${path}: 'title' must not be quoted, the quotes would print in the heading: ${title}`);
  }

  const h1 = findH1(body);
  if (h1 !== null) errors.push(`${path}: H1 '${h1}' found; the frontmatter title is the heading, drop the H1`);

  return errors;
}

function main(paths: string[]): number {
  const errors = paths.flatMap(checkFile);
  if (!errors.length) return 0;

  console.log("OKF frontmatter check failed:\n");
  for (const error of errors) console.log(`  - ${error}`);
  console.log(`\n${errors.length} issue(s) in ${paths.length} file(s). See CLAUDE.md for the OKF convention.`);
  return 1;
}

process.exit(main(process.argv.slice(2)));
