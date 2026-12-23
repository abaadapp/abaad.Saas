// يحلّ استيرادات '.js' في شيفرة الخادم إلى ملفّات TypeScript نفسها (Node ينزع الأنواع) — لاستدعاء الخدمات مباشرةً بلا إقلاع Adonis.
import { registerHooks } from 'node:module'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
registerHooks({ resolve(spec, ctx, next) {
  if (/^\.\.?\//.test(spec) && spec.endsWith('.js') && ctx.parentURL?.endsWith('.ts')) { const u = new URL(spec.slice(0, -3) + '.ts', ctx.parentURL); if (existsSync(fileURLToPath(u))) return next(u.href, ctx) }
  return next(spec, ctx)
} })
