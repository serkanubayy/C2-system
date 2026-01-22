import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,      // Docker içinden dışarı erişim için ŞART
    strictPort: true, // Eğer 5173 doluysa hata ver, başka porta geçme
    port: 5173,      // Portu sabitle
    watch: {
      usePolling: true, // Windows üzerinde Docker kullanıyorsan bu ŞART
    }
  }
})