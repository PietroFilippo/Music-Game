// Browser storage can be blocked (private browsing, disabled site data) or full.
// Reads then behave as if nothing was saved and writes are skipped, so the app
// keeps working for the current visit.

// The last value parsed for each key, with the text it came from. Home and Stats
// ask for scores and answers topic by topic, and the answer history can reach a
// megabyte, so it is parsed again only when the saved text has changed.
const parsed = new Map<string, { raw: string; value: unknown }>();

/** Dispatched on window when progress changed somewhere the open screens do not see, so they read it again: an import, or a try of an exercise. */
export const PROGRESS_CHANGED = 'musicgame:progress-changed';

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

// The keys whose newest value could not be saved.
const unsaved = new Set<string>();

/** Whether anything from this visit is not saved, for the results screen to say so. */
export const saveFailed = (): boolean => unsaved.size > 0;

/** False when the value could not be saved (storage blocked or full). */
export function writeStored(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    unsaved.delete(key);
    return true;
  } catch {
    unsaved.add(key); // Keep going without saving.
    return false;
  }
}

export function removeStored(key: string): void {
  try {
    window.localStorage.removeItem(key);
    unsaved.delete(key);
  } catch { /* Nothing was saved. */ }
}
