// Browser storage can be blocked (private browsing, disabled site data) or full.
// Reads then behave as if nothing was saved and writes are skipped, so the app
// keeps working for the current visit.

export function readStored(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/** False when the value could not be saved (storage blocked or full). */
export function writeStored(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // Keep going without saving.
  }
}

export function removeStored(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch { /* Nothing was saved. */ }
}
