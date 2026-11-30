import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'

const sBuildRoot = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  root: sBuildRoot,
  server: {
    fs: { allow: [sBuildRoot, fileURLToPath(new URL('../src/img', import.meta.url)),
      fileURLToPath(new URL('../src/l10n', import.meta.url))] },
  },
  build: {
    emptyOutDir: true,
    lib: {
      entry: 'frontend/index.ts',
      name: 'HcSharedAppCoreBundle',
      formats: ['iife'],
      fileName: () => 'hc_shared_app_core.js',
    },
    outDir: '../src/js',
    sourcemap: false,
  },
})
