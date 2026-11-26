/**
 * Keeps a name token (e.g. `{الاسم}`) atomic while the user edits plain text:
 * an edit that cuts into a token removes the whole token, and typing inside one
 * lands right after it. Returns the guarded text and where the caret should go.
 */
export function guardTokenEdit(
  prev: string,
  next: string,
  token: string,
): { text: string; caret: number } {
  let p = 0;
  const max = Math.min(prev.length, next.length);
  while (p < max && prev[p] === next[p]) p++;
  let s = 0;
  while (s < max - p && prev[prev.length - 1 - s] === next[next.length - 1 - s]) s++;

  let start = p;
  let end = prev.length - s;
  const inserted = next.slice(p, next.length - s);

  for (let i = prev.indexOf(token); i !== -1; i = prev.indexOf(token, i + token.length)) {
    const a = i;
    const b = i + token.length;
    if (start === end && start > a && start < b) {
      // Typing inside a token: put it after the token instead.
      start = end = b;
    } else if (start < b && end > a && !(start <= a && end >= b)) {
      start = Math.min(start, a);
      end = Math.max(end, b);
    }
  }

  const text = prev.slice(0, start) + inserted + prev.slice(end);
  return { text, caret: start + inserted.length };
}
