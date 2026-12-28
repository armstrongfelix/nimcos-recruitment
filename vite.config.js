import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Vite configuration: React plugin gives us JSX support and fast refresh.
export default defineConfig({
  plugins: [react()],
})
