import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const appRoot = fileURLToPath(new URL('../', import.meta.url));
const appNodeModules = fileURLToPath(new URL('../node_modules/', import.meta.url));

export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      allow: [appRoot],
    },
  },
  resolve: {
    alias: [
      {
        find: /^react-dom$/,
        replacement: `${appNodeModules}react-dom/index.js`,
      },
      {
        find: /^react-dom\/(.*)$/,
        replacement: `${appNodeModules}react-dom/$1`,
      },
      {
        find: /^react$/,
        replacement: `${appNodeModules}react/index.js`,
      },
      {
        find: /^react\/(.*)$/,
        replacement: `${appNodeModules}react/$1`,
      },
      {
        find: /^react-transition-group\/TransitionGroupContext$/,
        replacement: fileURLToPath(
          new URL('../node_modules/react-transition-group/esm/TransitionGroupContext.js', import.meta.url)
        ),
      },
    ],
  },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    setupFiles: fileURLToPath(
      new URL('./node_modules/@kinvolk/headlamp-plugin/config/setupTests.js', import.meta.url)
    ),
    server: {
      deps: {
        inline: ['@mui/material', '@mui/system', '@mui/utils', '@emotion/react', '@emotion/styled'],
      },
    },
  },
});
