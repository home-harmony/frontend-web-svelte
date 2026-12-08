/** Storage access that never throws (private mode, quota, sandboxed iframes). */
export function readStorage(storage: 'local' | 'session', key: string): string | null {
  try {
    return resolve(storage)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeStorage(
  storage: 'local' | 'session',
  key: string,
  value: string | null,
): void {
  try {
    const target = resolve(storage);
    if (value === null) {
      target?.removeItem(key);
    } else {
      target?.setItem(key, value);
    }
  } catch {
    // Ignore storage quota or restricted context failures.
  }
}

function resolve(storage: 'local' | 'session'): Storage | null {
  if (storage === 'local') {
    return typeof localStorage === 'undefined' ? null : localStorage;
  }
  return typeof sessionStorage === 'undefined' ? null : sessionStorage;
}
