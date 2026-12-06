/** Greedy word wrap, like Python's textwrap.wrap: a word longer than the width is split. */
export function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (let word of text.split(/\s+/).filter(Boolean)) {
    while (word.length > width) {
      const room = current ? width - current.length - 1 : width;
      if (room > 0) {
        lines.push(current ? `${current} ${word.slice(0, room)}` : word.slice(0, room));
        word = word.slice(room);
      } else {
        lines.push(current);
      }
      current = "";
    }
    if (!current) current = word;
    else if (current.length + 1 + word.length <= width) current += ` ${word}`;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}
