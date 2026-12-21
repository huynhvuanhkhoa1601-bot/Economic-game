import path from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, 'shared'),
      '@engine': path.resolve(__dirname, 'server/engine'),
    },
  },
  test: {
    include: ['server/**/*.test.ts', 'shared/**/*.test.ts'],
  },
});
