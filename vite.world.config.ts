// THE 2.0 TECHNICAL TEST AS ONE FILE: world-test.html with everything inlined,
// so it opens on a phone from a link with no server (scripts/worldfile.mjs).
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  define: { __BUILD_TAG__: JSON.stringify('2.0 technical test') },
  build: {
    outDir: 'dist-world',
    emptyOutDir: true,
    target: 'es2020',
    assetsInlineLimit: 10_000_000,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 100_000,
    rollupOptions: { input: 'world-test.html', output: { codeSplitting: false } },
  },
})
