import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Um único index.html: abre de um pendrive, do GitHub Pages ou de um Orange Pi sem internet.
export default defineConfig({ base: './', plugins: [viteSingleFile()], build: { target: 'es2022', chunkSizeWarningLimit: 4000 } })
