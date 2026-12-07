import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
  localStorage.clear();
  // The settings provider writes the theme's palette on <html>.
  const root = document.documentElement;
  root.removeAttribute('style');
  root.removeAttribute('data-appearance');
  root.removeAttribute('data-theme');
});
