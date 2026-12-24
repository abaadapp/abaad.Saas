// يحلّ استيرادات '.js' في شيفرة الخادم إلى ملفّات TypeScript نفسها (Node ينزع الأنواع) — لاستدعاء الخدمات مباشرةً بلا إقلاع Adonis.
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
registerHooks({ resolve(spec, ctx, next) {
  if (/^\.\.?\//.test(spec) && spec.endsWith('.js') && ctx.parentURL?.endsWith('.ts')) { const u = new URL(spec.slice(0, -3) + '.ts', ctx.parentURL); if (existsSync(fileURLToPath(u))) return next(u.href, ctx) }
  return next(spec, ctx)
},
// t3/sale.ts ومكتبةُ C15 يستعملان خصائص المُنشئ (constructor(public x)) — تحتاج تحويلًا لا نزعًا
load(url, ctx, next) {
  if (!/\/t3\/sale\.ts$|\/app\/pdf\/(?!generated\/).*\.ts$/.test(url)) return next(url, ctx)
  return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(readFileSync(fileURLToPath(url), 'utf8'), { mode: 'transform' }) }
} })
