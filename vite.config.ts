import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Explicit allowlist. No general access to NEXT_PUBLIC_* or the build environment.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'NEXT_PUBLIC_CREEM_CHECKOUT_URL')
  return {
    plugins: [react()],
    base: './',
    envPrefix: [],
    define: {
      'import.meta.env.NEXT_PUBLIC_CREEM_CHECKOUT_URL': JSON.stringify(
        env.NEXT_PUBLIC_CREEM_CHECKOUT_URL ?? '',
      ),
    },
    build: { chunkSizeWarningLimit: 700 },
  }
})
