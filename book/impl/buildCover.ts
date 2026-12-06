/**
 * The cover: generated, not drawn.
 *
 * An SVG built from package.json `book` with its cover photograph across the bottom,
 * rasterized by headless Chrome (`rasterizeSvg`). Built rather than committed so the title,
 * subtitle and author printed on it cannot drift from the metadata pandoc sets inside
 * the book.
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import { CHROME, RASTER_FORMAT, RASTER_SCALE } from "../consts";
import { ROOT, type Site } from "../context";
import { errorMessage } from "../errorMessage";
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
      written = await rasterizeSvg(source, destination, profile);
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

/**
 * Rasterize with headless Chrome: the cover's SVG, and the diagram pages.
 *
 * Headless Chrome rather than a standalone rasterizer: Chrome is already on the
 * machine, so this costs no install, and it is the engine both were drawn against —
 * the cover's gradient mask and system fonts, and the diagrams' live components and
 * the site's stylesheet. If it is missing the book is built without a cover and its
 * diagrams stay as code blocks.
 */

/** Screenshot one SVG file at its own size. True if the image was written. */
async function rasterizeSvg(svg: string, destination: string, profile: string): Promise<boolean> {
  let size: [number, number];
  try {
    size = svgSize(fs.readFileSync(svg, "utf8"));
  } catch (error) {
    console.error(`  warning: cannot size ${path.basename(svg)}: ${errorMessage(error)}`);
    return false;
  }
  return screenshot(pathToFileURL(svg).href, destination, { size, scale: RASTER_SCALE, profile });
}

/**
 * The pixel size an SVG should be screenshotted at.
 *
 * Chrome's window is the viewport it captures, so a wrong size crops the cover or
 * pads it with blank paper. A declared pixel width and height win; a relative one
 * says nothing about intrinsic size, so the viewBox answers instead.
 */
function svgSize(markup: string): [number, number] {
  const root = /<svg\b([^>]*)>/i.exec(markup);
  if (!root) throw new Error("markup has no <svg> element");
  const attribute = (name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(root[1])?.[1] ?? "";
  const width = attribute("width").replace(/px$/, "");
  const height = attribute("height").replace(/px$/, "");
  if (/^\d+$/.test(width) && /^\d+$/.test(height)) return [Number(width), Number(height)];
  const box = attribute("viewBox").trim().split(/\s+/);
  if (box.length === 4) return [Math.round(Number(box[2])), Math.round(Number(box[3]))];
  throw new Error("svg declares neither a pixel size nor a viewBox");
}
