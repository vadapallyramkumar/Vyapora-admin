import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** Vite requires a leading and trailing slash. Pages project sites use `/<repo>/`. */
function pagesBase(): string {
  const raw = process.env.BASE_PATH?.trim()
  if (!raw || raw === '/') return '/'
  const withLeading = raw.startsWith('/') ? raw : `/${raw}`
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`
}

// https://vite.dev/config/
// GitHub Pages project sites need `/<repo>/`. Render/root hosts can leave BASE_PATH unset.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: pagesBase(),
})
