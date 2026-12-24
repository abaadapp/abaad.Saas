import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import adonisjs from '@adonisjs/vite/client'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * resources/{js,css} روابط رمزيّة إلى واجهة أبعاد في جذر المستودع، فيكتب Vite مفاتيح الـmanifest
 * بمسارها الحقيقيّ («../../resources/…») بينما يطلبها القالب بـ«resources/…». خادم التطوير لا يتأثّر،
 * أمّا النسخة المبنيّة (حزمة app2) فكانت تسقط بـ«Cannot find chunk in the manifest». تُعاد المفاتيح إلى داخل الجذر.
 */
function manifestKeysInsideRoot() {
  const fix = (k: string) => k.replace(/^(\.\.\/)+resources\//, 'resources/')
  return {
    name: 'abaad-manifest-keys-inside-root',
    apply: 'build' as const,
    writeBundle(options: { dir?: string }) {
      const file = join(options.dir ?? '', '.vite/manifest.json')
      if (!existsSync(file)) return
      const manifest = JSON.parse(readFileSync(file, 'utf8')) as Record<string, any>
      const out: Record<string, any> = {}
      for (const [key, chunk] of Object.entries(manifest)) {
        if (typeof chunk.src === 'string') chunk.src = fix(chunk.src)
        for (const list of ['imports', 'dynamicImports']) if (Array.isArray(chunk[list])) chunk[list] = chunk[list].map(fix)
        out[fix(key)] = chunk
      }
      writeFileSync(file, JSON.stringify(out, null, 2))
    },
  }
}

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
    manifestKeysInsideRoot(),
  ],
  resolve: {
    alias: {
      '@': `${import.meta.dirname}/resources/js`,
    },
  },
})
