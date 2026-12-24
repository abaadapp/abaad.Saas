// يحلّ استيرادات '.js' ← '.ts' ويحوّل خصائص المُنشئ، لتشغيل شيفرة الخادم مباشرةً بلا إقلاع Adonis
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const MUT = process.env.C15_LOAD_MUTANTS // نسخةُ الطفرات (generated-mut) بدل المولَّد
const swap = (r) => (MUT ? { ...r, url: r.url.replace('/app/pdf/generated/', '/app/pdf/generated-mut/') } : r)
registerHooks({
  resolve(spec, ctx, next) {
    if (/^\.\.?\//.test(spec) && spec.endsWith('.js') && ctx.parentURL?.endsWith('.ts')) { const u = new URL(spec.slice(0, -3) + '.ts', ctx.parentURL); if (existsSync(fileURLToPath(u))) return swap(next(u.href, ctx)) }
    return swap(next(spec, ctx))
  },
  load(url, ctx, next) {
    if (!/\/(t3\/sale|pdf\/.*)\.ts$/.test(url)) return next(url, ctx)
    return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(readFileSync(fileURLToPath(url), 'utf8'), { mode: 'transform' }) }
  },
})
