import { configDefaults, defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default mergeConfig(viteConfig, defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
    // The longest tests build whole question banks and take several seconds on a busy machine,
    // where the default 5 s failed them at random.
    testTimeout: 30_000,
    // Agent worktrees live under .claude/ and carry their own node_modules.
    exclude: [...configDefaults.exclude, '.claude/**'],
  },
}));
