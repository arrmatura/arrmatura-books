import { GlobalRegistrator } from "@happy-dom/global-registrator";

/** Preloaded by `bun test`, see `bunfig.toml`. Every test file shares this one DOM and one process. */
GlobalRegistrator.register({ url: "http://localhost:3000/" });

/** Bun's fake timers leave `requestAnimationFrame` alone; going through `setTimeout` puts frames under their control. */
globalThis.requestAnimationFrame = (callback) => Number(setTimeout(() => callback(performance.now()), 16));
globalThis.cancelAnimationFrame = (handle) => clearTimeout(handle);
