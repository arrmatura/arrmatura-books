/** Prints `errors` as a list under `title`, then their count and `tail`; the exit code of the check, 0 with no error. */
export function reportErrors(title: string, errors: string[], tail: string): number {
  if (!errors.length) return 0;

  console.log(`${title}:\n`);
  for (const error of errors) console.log(`  - ${error}`);
  console.log(`\n${errors.length} issue(s) in ${tail}`);
  return 1;
}
