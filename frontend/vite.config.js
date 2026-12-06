import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite config: React plugin + the dev server on port 5173 (the origin the backend's CORS allows).
// `test` is read by Vitest, so tests share the same config.
export default defineConfig({
    plugins: [react()],
    server: { port: 5173, strictPort: true },
    preview: { port: 5173, strictPort: true },
    test: {
        environment: 'jsdom',
        setupFiles: './test/setup.js',
        globals: true,
    },
});
