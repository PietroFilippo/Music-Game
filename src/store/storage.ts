// Browser storage can be blocked (private browsing, disabled site data) or full.
// Reads then behave as if nothing was saved and writes are skipped, so the app
// keeps working for the current visit.

// The last value parsed for each key, with the text it came from. Home and Stats
// ask for scores and answers topic by topic, and the answer history can reach a
// megabyte, so it is parsed again only when the saved text has changed.
const parsed = new Map<string, { raw: string; value: unknown }>();

/** The saved value, or undefined. It is shared between calls: copy it before changing anything in it. */
export function readStored(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return undefined;
    const known = parsed.get(key);
    if (known?.raw === raw) return known.value;
    const value: unknown = JSON.parse(raw);
    parsed.set(key, { raw, value });
    return value;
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
