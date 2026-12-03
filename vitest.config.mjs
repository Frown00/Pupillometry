import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    maxWorkers: 1,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx,ts,tsx}'],
      exclude: [
        'src/**/*.d.ts',
        'src/**/*.spec.{ts,tsx}',
        'src/**/*.test.{ts,tsx}',
        'src/**/__tests__/**',
        'src/renderer/test-setup.ts',
      ],
      reporter: ['text-summary', 'html', 'json-summary'],
      reportsDirectory: './coverage',
    },
    projects: [
      {
        test: {
          name: 'node',
          include: ['src/**/*.spec.ts', 'src/**/*.test.ts'],
          exclude: ['src/renderer/**'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'ui',
          include: [
            'src/renderer/**/*.spec.ts',
            'src/renderer/**/*.spec.tsx',
            'src/renderer/**/*.test.ts',
            'src/renderer/**/*.test.tsx',
          ],
          environment: 'jsdom',
          environmentOptions: {
            jsdom: { url: 'http://localhost/' },
          },
          setupFiles: ['./src/renderer/test-setup.ts'],
        },
      },
    ],
  },
});
