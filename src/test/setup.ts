import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { setAskedTest } from '../store/attempts';

afterEach(() => {
  // Each test starts as a fresh page: App has not loaded the question banks yet.
  setAskedTest(null);
  cleanup();
  localStorage.clear();
  // The settings provider writes the theme's palette on <html>.
  const root = document.documentElement;
  root.removeAttribute('style');
  root.removeAttribute('data-appearance');
  root.removeAttribute('data-theme');
});
