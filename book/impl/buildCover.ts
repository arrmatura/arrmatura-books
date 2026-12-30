/**
 * The cover: generated, not drawn.
 *
 * An SVG built from package.json `book` with its cover photograph across the bottom,
 * rasterized by headless Chrome (`screenshot`). Built rather than committed so the title,
 * subtitle and author printed on it cannot drift from the metadata pandoc sets inside
 * the book.
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import { CHROME, COVER_HEIGHT, COVER_WIDTH, RASTER_FORMAT, RASTER_SCALE } from "../consts";
import { ROOT, type Site } from "../context";
import { relativePosix } from "../relativePosix";
import { coverSvg } from "./coverSvg";
import { rasterHash } from "./rasterHash";
import { screenshot } from "./screenshot";

/**
 * Render the book's cover and return its path relative to ROOT, or null if it was not.
 *
 * Content-addressed, so the cover costs a render only when the metadata or the
 * photograph changes. The cover directory (build/cover) holds exactly one cover:
 * unlike a diagram, there is never a second one to serve, so a superseded
 * file is removed rather than left in the cache.
 */
export async function buildCover(site: Site): Promise<string | null> {
  if (!fs.existsSync(site.coverPhoto)) {
    console.error(`  warning: ${relativePosix(ROOT, site.coverPhoto)} is missing; the book has no cover`);
    return null;
  }
  if (!fs.existsSync(CHROME)) {
    console.error("  warning: Chrome is missing; the book has no cover");
    return null;
  }
  const covers = path.join(site.build, "cover");
  const [width, height] = pngSize(site.coverPhoto);
  const { title, subtitle = "", author = "" } = site.metadata;
  const photo = dataUri(site.coverPhoto, "image/png");
  const markup = coverSvg(title, subtitle, author, photo, width / height, site.coverColors);
  fs.mkdirSync(covers, { recursive: true });
  const destination = path.join(covers, `${rasterHash(`${RASTER_SCALE}\n${markup}`)}.${RASTER_FORMAT}`);
  if (!fs.existsSync(destination)) {
    const source = path.join(covers, "cover.svg");
    fs.writeFileSync(source, markup);
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), "book-cover-"));
    let written: boolean;
    try {
      const url = pathToFileURL(source).href;
      const size: [number, number] = [COVER_WIDTH, COVER_HEIGHT];
      written = await screenshot(url, destination, { size, scale: RASTER_SCALE, profile });
    } finally {
      fs.rmSync(profile, { recursive: true, force: true });
      fs.rmSync(source, { force: true });
    }
    if (!written) return null;
    for (const stale of fs.readdirSync(covers)) {
      const file = path.join(covers, stale);
      if (stale.endsWith(`.${RASTER_FORMAT}`) && file !== destination) fs.unlinkSync(file);
    }
    console.log(`  cover rendered -> ${destination}`);
  }
  return relativePosix(ROOT, destination);
}

/** [width, height] from a PNG's IHDR, which is always the first chunk. */
function pngSize(file: string): [number, number] {
  const header = fs.readFileSync(file).subarray(0, 24);
  if (header.subarray(0, 8).toString("latin1") !== "\x89PNG\r\n\x1a\n") {
    throw new Error(`${path.basename(file)} is not a PNG`);
  }
  return [header.readUInt32BE(16), header.readUInt32BE(20)];
}

/**
 * A file as a data: URI, so the generated SVG is self-contained.
 *
 * Self-contained is what makes the cache correct: the digest that names the
 * rasterized cover is taken over the SVG's text, so with the photograph inside it a
 * replaced photograph changes the digest and the cover is re-rendered.
 */
function dataUri(file: string, mediaType: string): string {
  return `data:${mediaType};base64,${fs.readFileSync(file).toString("base64")}`;
}
