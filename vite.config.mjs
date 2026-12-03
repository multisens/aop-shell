// Build of the single-page application of the shell: the sources in web/,
// the result in dist/, which the Express server of the shell serves; the
// tests of its components, with vitest on jsdom.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
    root: 'web',
    plugins: [react()],
    build: {
        outDir: '../dist',
        emptyOutDir: true,
    },
    test: {
        environment: 'jsdom',
        include: ['src/**/*.test.{js,jsx}'],
    },
});
