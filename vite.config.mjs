// Build of the single-page application of the shell: the sources in web/,
// the result in dist/, which the Express server of the shell serves.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
    root: 'web',
    plugins: [react()],
    build: {
        outDir: '../dist',
        emptyOutDir: true,
    },
});
