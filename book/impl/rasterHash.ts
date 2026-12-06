import { createHash } from "node:crypto";

/**
 * The name of a rasterized image: a digest of the source it was rendered from.
 *
 * Content-addressing gives the cache for free — an unchanged source is already on
 * disk and is never re-rendered, and an edited one cannot be confused with its own
 * earlier version. Callers fold the render scale into what they hash, because
 * otherwise retuning a scale would serve every old PNG as a hit forever. Trailing
 * whitespace is normalized away so a cosmetic edit does not cost a render.
 */
export function rasterHash(source: string): string {
  const normalized = source
    .trim()
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .join("\n");
  return createHash("sha256").update(normalized).digest("hex").slice(0, 12);
}
