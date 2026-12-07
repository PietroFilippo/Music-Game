import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { setHiddenIds } from '../store/attempts';

beforeEach(() => setHiddenIds({}));

afterEach(() => {
  cleanup();
  localStorage.clear();
});
