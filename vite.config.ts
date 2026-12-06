import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative asset paths so the build works on web portals, itch.io and inside Capacitor/Tauri.
  base: './',
  test: {
    include: ['src/**/*.test.ts'],
  },
});
