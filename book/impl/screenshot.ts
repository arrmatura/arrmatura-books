import { type ChildProcess, spawn } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { delay } from "ultimus";
import { CHROME, RASTER_TIMEOUT_MS } from "../consts";
import { ROOT } from "../context";
import { chromeArgs } from "./chromeArgs";

/**
 * Screenshot the page at `url` with headless Chrome. True if the image was written.
 *
 * `profile` is a throwaway user-data directory, and the screenshot lands on a
 * partial path that is renamed into place only once complete — see RASTER_TIMEOUT_MS
 * for why, and note that a half-written file left in the cache would otherwise be
 * served as a hit forever.
 */
export async function screenshot(url: string, destination: string, shot: Shot): Promise<boolean> {
  if (!fs.existsSync(CHROME)) return false;
  const [width, height] = shot.size;
  // Chrome picks the format from the extension and refuses anything it does not
  // know, so the in-progress name keeps the real extension last rather than
  // appending .part to it.
  const extension = path.extname(destination);
  const partial = path.join(path.dirname(destination), `${path.basename(destination, extension)}.part${extension}`);
  fs.rmSync(partial, { force: true });
  const child = spawn(
    CHROME,
    [
      ...chromeArgs(shot.profile),
      ...(shot.args ?? []),
      `--window-size=${width},${height}`,
      `--force-device-scale-factor=${shot.scale}`,
      `--screenshot=${partial}`,
      url,
    ],
    { stdio: "ignore", cwd: ROOT }
  );
  let written: boolean;
  try {
    written = await settled(partial, child);
  } finally {
    child.kill();
  }
  if (!written) {
    console.error(
      `  warning: rasterizing ${path.basename(destination)} did not finish within ${RASTER_TIMEOUT_MS / 1000}s`
    );
    fs.rmSync(partial, { force: true });
    return false;
  }
  fs.renameSync(partial, destination);
  return true;
}

const RASTER_POLL_MS = 200;

/**
 * Wait until `file` has been written and has stopped growing. True if it was.
 *
 * Chrome does not exit after taking its screenshot, so there is no exit code to
 * wait for: the file appearing, and then holding its size across two polls, is the
 * signal that it is complete rather than half-written.
 */
async function settled(file: string, child: ChildProcess): Promise<boolean> {
  const deadline = Date.now() + RASTER_TIMEOUT_MS;
  let previous = -1;
  while (Date.now() < deadline) {
    await delay(RASTER_POLL_MS);
    if (!fs.existsSync(file)) {
      if (child.exitCode !== null) return false; // chrome gave up before writing anything
      continue;
    }
    const { size } = fs.statSync(file);
    if (size && size === previous) return true;
    previous = size;
  }
  return false;
}

/** How a page is shot: its window in CSS pixels, the device scale, the profile, any extra flags. */
type Shot = {
  size: [number, number];
  scale: number;
  profile: string;
  args?: string[];
};
