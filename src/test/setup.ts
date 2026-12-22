import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { setAskedTest } from '../store/attempts';

// jsdom has no layout: its window.scrollTo only logs "not implemented".
window.scrollTo = vi.fn();

afterEach(() => {
  // Each test starts as a fresh page: App has not loaded the question banks yet.
  setAskedTest(null);
  cleanup();
  localStorage.clear();
  // The screen on show lives in the history entry (useRoute).
  window.history.replaceState(null, '');
  // The settings provider writes the theme's palette on <html>.
  const root = document.documentElement;
  root.removeAttribute('style');
  root.removeAttribute('data-appearance');
  root.removeAttribute('data-theme');
});
