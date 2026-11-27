/** The singular of `word`, by spelling alone: `Goals` -> `Goal`, `Weaknesses` -> `Weakness`, `Success` and `Bias` stay. */
const singular = (word: string): string => {
  if (word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.endsWith("sses")) return word.slice(0, -2);
  return /[^suia]s$/.test(word) ? word.slice(0, -1) : word;
};

/** The plural of a singular `word`, by spelling alone: `Policy` -> `Policies`, `Process` -> `Processes`. */
const plural = (word: string): string => {
  if (/(s|x|z|ch|sh)$/.test(word)) return `${word}es`;
  return /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`;
};

/** `word` and its other number: the singular of a plural, else the plural. `Goals` -> `Goal`, `Process` -> `Processes`. */
export const aliases = (word: string): [string, string] => {
  const one = singular(word);
  return [word, one === word ? plural(word) : one];
};
