import * as path from "node:path";

/** A path relative to `from`, with forward slashes, as markdown and pandoc expect. */
export const relativePosix = (from: string, to: string) => path.relative(from, to).split(path.sep).join("/");
