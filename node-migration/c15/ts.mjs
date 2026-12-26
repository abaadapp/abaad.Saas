// يحلّ استيرادات '.js' ← '.ts' ويحوّل خصائص المُنشئ، لتشغيل شيفرة الخادم مباشرةً بلا إقلاع Adonis
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const MUT = process.env.C15_LOAD_MUTANTS // نسخةُ الطفرات (generated-mut) بدل المولَّد
const swap = (r) => (MUT ? { ...r, url: r.url.replace('/app/pdf/generated/', '/app/pdf/generated-mut/') } : r)
// طفراتُ مكتبة المولَّد (policy.mjs): العيبُ الذي قرأ كلَّ سياسةٍ «مطفأة» يُعاد كما كان، والفحصُ يجب أن يسقط
const OLD = process.env.C15_OLD_PARSER // silent: يرمي استثناءَ PHP · loud: يرمي عجزًا · swallow: عجزٌ وحارسُ البلع مرفوع (العيبُ الأصليّ)
const mutate = (file, src) => {
  if (!OLD) return src
  const swap = (a, b) => { if (!src.includes(a)) throw new Error('طفرةٌ لم تجد موضعها: ' + a); src = src.replace(a, b) }
  if (file.endsWith('/app/runtime/carbon.ts')) swap("    const names: string[] = []\n", `    if (/[\\\\P]/.test(f)) throw new ${OLD === 'silent' ? "PhpError('InvalidArgumentException', " : 'Unsupported('}'C15: createFromFormat ' + f)\n    const names: string[] = []\n`)
  if (OLD === 'swallow' && file.endsWith('/app/runtime/core.ts')) swap('if (e instanceof Unsupported ||', 'if (false && e instanceof Unsupported ||')
  return src
}
registerHooks({
  resolve(spec, ctx, next) {
    if (/^\.\.?\//.test(spec) && spec.endsWith('.js') && ctx.parentURL?.endsWith('.ts')) { const u = new URL(spec.slice(0, -3) + '.ts', ctx.parentURL); if (existsSync(fileURLToPath(u))) return swap(next(u.href, ctx)) }
    return swap(next(spec, ctx))
  },
  load(url, ctx, next) {
    if (!/\/(t3\/sale|(?:pdf|runtime)\/.*)\.ts$/.test(url)) return next(url, ctx)
    return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(mutate(fileURLToPath(url), readFileSync(fileURLToPath(url), 'utf8')), { mode: 'transform' }) }
  },
})
