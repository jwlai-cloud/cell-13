/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

// Served as a GitHub project page at https://<user>.github.io/cell-13/
export default defineConfig({
  base: '/cell-13/',
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
