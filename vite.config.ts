import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  // Expose the `apiURL` env variable to client code (Vite only exposes VITE_* by default)
  envPrefix: ['VITE_', 'apiURL'],
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react(),tailwindcss()],
})
