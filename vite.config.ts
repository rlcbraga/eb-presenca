import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { localApiPlugin } from './localApiPlugin.ts';

export default defineConfig({
  plugins: [react(), localApiPlugin()],
  server: {
    host: true,
    port: 5173,
  },
});
