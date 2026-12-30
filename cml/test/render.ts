import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { launchWebApp } from "arrmatura-web/core";

const CML_DIR = join(import.meta.dir, "..");

/** The CML of `cml/<file>` as text: an imported `.xml` is an object, not text. */
export const cmlOf = (file: string) => readFileSync(join(CML_DIR, file), "utf8");

let mounted: ReturnType<typeof launchWebApp> | undefined;

/**
 * Renders `<App />` from `components` into a fresh root, and waits for the frames it schedules.
 * The app rendered before is disposed first, so its services stop reacting.
 */
export async function render(components: unknown[], resources: Record<string, unknown> = {}) {
  mounted?.done();
  document.body.innerHTML = '<div id="root"></div>';
  mounted = launchWebApp({ rootElement: "root", template: "<App />", components, resources });
  await settle();
}

/** Frames `settle` waits for: more than any chain of steps a render or a click starts. */
const SETTLE_FRAMES = 5;

/**
 * Waits for the frames and timers a render or a click schedules. It counts frames, not milliseconds: on a busy
 * machine one slow frame outlasts a fixed delay, which then ends before the timers that frame queued.
 */
export const settle = async () => {
  for (let frame = 0; frame < SETTLE_FRAMES; frame++) await new Promise(requestAnimationFrame);
};

const ATOMIC_DIR = join(import.meta.dir, "../../node_modules/arrmatura-web/modules/atomic/cml");

/** The CML of every arrmatura-web atom. */
export const atomicCml = () =>
  readdirSync(ATOMIC_DIR, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith(".xml"))
    .map((file) => readFileSync(join(ATOMIC_DIR, file), "utf8"));
