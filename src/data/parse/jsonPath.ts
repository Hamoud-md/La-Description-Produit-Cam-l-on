/** Minimal JSONPath resolver for paths produced by this code base: `$.a.b[0].c`. */
export function resolveJsonPath(root: unknown, path: string): { found: boolean; value: unknown } {
  if (!path.startsWith('$')) return { found: false, value: undefined };
  const segments = [...path.slice(1).matchAll(/\.([^.[\]]+)|\[(\d+)\]/g)];
  const consumed = segments.map((segment) => segment[0]).join('');
  if (consumed !== path.slice(1)) return { found: false, value: undefined };
  let current: unknown = root;
  for (const segment of segments) {
    const key = segment[1] ?? Number(segment[2]);
    if (current === null || typeof current !== 'object' || !(key in (current as object))) return { found: false, value: undefined };
    current = (current as Record<string | number, unknown>)[key];
  }
  return { found: true, value: current };
}

/** True when `path` resolves to a string that contains `excerpt` verbatim. */
export function quoteExists(root: unknown, path: string, excerpt: string): boolean {
  const { found, value } = resolveJsonPath(root, path);
  return found && typeof value === 'string' && value.includes(excerpt);
}
