import { capitalize } from "ultimus";
import { ORDER_PREFIX_RE } from "./consts";

/** The name the tree shows for a file or folder: its order prefix and extension dropped, `-` and `_` read as spaces. */
export function prettifyName(path: string): string {
  const tail = path.split("/").pop() ?? path;
  const [base] = tail.split(".");
  const cleaned = base.replace(ORDER_PREFIX_RE, "").replaceAll(/[_-]/g, " ");
  if (!cleaned) return base;
  return capitalize(cleaned);
}
