/** The flags every Chrome run takes: headless, quiet, on a throwaway profile (see RASTER_TIMEOUT_MS). */
export const chromeArgs = (profile: string) => [
  "--headless",
  "--disable-gpu",
  "--hide-scrollbars",
  "--no-first-run",
  "--no-default-browser-check",
  `--user-data-dir=${profile}`,
];
