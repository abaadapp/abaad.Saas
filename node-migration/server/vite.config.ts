import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import adonisjs from '@adonisjs/vite/client'

/**
 * T0 — واجهة أبعاد كما هي (resources/js) خلف AdonisJS.
 * الفرق عن vite.config.js في أبعاد: laravel-vite-plugin ← @adonisjs/vite،
 * وبلا مولّد خطوط bunny (يحتاج بديلًا — مسجَّل في التقرير).
 */
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    adonisjs({
      entryPoints: ['resources/css/app.css', 'resources/js/app.tsx'],
      reload: ['resources/views/**/*.edge'],
    }),
  ],
  resolve: {
    alias: {
      '@': `${import.meta.dirname}/resources/js`,
    },
  },
})
