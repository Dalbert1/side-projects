import { defineConfig } from 'vite'

export default defineConfig({
  base: '/side-projects/elkcab/',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
  },
})
