import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  build: {
    emptyOutDir: false,
    lib: {
      entry: 'frontend/rich-editor.ts',
      name: 'HcSharedAppCoreRichEditor',
      formats: ['iife'],
      fileName: () => 'hc_shared_app_core_rich.js',
    },
    outDir: '../src/js',
    sourcemap: false,
  },
})
