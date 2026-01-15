import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ command }) => {
  return {
    plugins: [vue()],
    base: command === 'build' ? './' : '/',
    build: {
      assetsDir: '',
      rollupOptions: {
        output: {
          entryFileNames: 'main.js',
          chunkFileNames: 'chunks/[name].js',
          assetFileNames: (assetInfo) => {
            const name = assetInfo.name || ''
            if (name.endsWith('.css')) return 'main.css'
            return '[name][extname]'
          }
        }
      }
    }
  }
})
