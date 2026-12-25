// C1 — لا تُكتب قاعدةُ تحقّقٍ مرّتين.   node c1/duplicates.mjs      يخرج 1 عند قاعدةٍ تُطبَّق مرّتين
//  (1) صنفُ قاعدةٍ في المحرّك (core/validation) له نسخةٌ في قسمٍ آخر   (2) قاعدةٌ تُزاد على إعلانٍ مولَّدٍ يحملها أصلًا. الرسالةُ تبقى واحدة (MessageBag يُسقط المكرَّر كما في Laravel)، لكنّ نسختين تقرّران فيُرفض ما ترفضه إحداهما وحدَها
//  (3) قائمةُ قواعدَ مكتوبةٌ بيدٍ لحقلٍ له إعلانٌ مولَّد: تُقال ولا تُسقط — هي مساويةٌ اليوم وتفترق عند أوّل تعديلٍ في Laravel   (4) مُحقِّقٌ غيرُ المحرّك
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), APP = resolve(POC, 'server/app')
const files = readdirSync(APP, { recursive: true }).filter((f) => f.endsWith('.ts')).map((f) => [f, readFileSync(resolve(APP, f), 'utf8')])
const mine = (f) => f.startsWith('core/validation/'), engine = new Map()
for (const [f, s] of files) if (mine(f)) for (const m of s.matchAll(/class (\w+) extends RuleObject/g)) engine.set(m[1], f)
const copies = [], twice = []
for (const [f, s] of files) {
  if (mine(f)) continue
  for (const m of s.matchAll(/class (\w+) extends RuleObject/g)) if (engine.has(m[1])) copies.push(`${f}: نسخةٌ من ${m[1]} (${engine.get(m[1])})`)
  // دالّةٌ تزيد صنفًا على مجموعةٍ جاهزة: ‎[...rules[field], new X()]‎
  for (const m of s.matchAll(/\[\s*\.\.\.[^\]]*\][^\]]*new (\w+)\(\)\s*\]|\[\s*\.\.\.[^,\]]+,\s*new (\w+)\(\)\s*\]/g)) {
    const rule = m[1] ?? m[2]; if (!engine.has(rule)) continue
    const fn = [...s.slice(0, m.index).matchAll(/(?:const|function) (\w+)/g)].map((x) => x[1]).reverse().find((n) => new RegExp(`export (const|function) ${n}\\b`).test(s))
    for (const [g, t] of files) for (const c of t.matchAll(new RegExp(`\\b${fn}\\((\\w+)\\.(\\w+)\\(`, 'g'))) {
      const from = new RegExp(`import \\* as ${c[1]} from '([^']*generated/[^']*)'`).exec(t)?.[1]?.split('/').pop().replace('.js', '.ts'), gen = from && files.find(([h]) => mine(h) && h.endsWith('/' + from))?.[1]
      if (!gen) { twice.push(`${g}: ${fn}(${c[1]}.${c[2]}…) — تعذّر معرفةُ إعلانه، راجعه بيدك`); continue }
      const decl = new RegExp(`^export (?:const|(?:async )?function) ${c[2]}\\b`, 'm').exec(gen)
      if (!decl) { twice.push(`${g}: ${fn}(${c[1]}.${c[2]}…) — لا إعلانَ بهذا الاسم، راجعه بيدك`); continue }
      const rest = gen.slice(decl.index + 1), end = rest.search(/^export /m), body = end < 0 ? rest : rest.slice(0, end)
      if (body.includes(`new ${rule}()`)) twice.push(`${g}: ${fn}(${c[1]}.${c[2]}…) يزيد ${rule} والإعلانُ المولَّد يحملها`)
    }
  }
}
const RULE = /^(required|nullable|sometimes|array|string|integer|bail|file|image)\b/, listsOf = (s) => [...s.matchAll(/(?:^|[{,\s])['"]?([\w.*]+)['"]?:\s*\[((?:\s*['"`][^'"`\n]*['"`]\s*,?)+)\]/g)].map((m) => [m[1], [...m[2].matchAll(/['"`]([^'"`]*)['"`]/g)].map((x) => x[1]).join('|')]).filter(([, r]) => RULE.test(r))
const gen = files.filter(([f]) => f.startsWith('core/validation/generated/')).map(([f, s]) => [f.split('/').pop(), listsOf(s)]), hand = []
for (const [f, s] of files) {
  if (mine(f) || /constants\.ts$|\/generated\//.test(f)) continue
  const L = listsOf(s), best = gen.map(([g, G]) => [g, L.filter(([k, r]) => G.some(([a, b]) => a === k && b === r)).length]).sort((a, b) => b[1] - a[1])[0]
  if (L.length > 1 && best[1]) hand.push(`${f}: ${best[1]} من ${L.length} قائمةً هي نفسُها في ${best[0]}`)
}
const second = files.filter(([f, s]) => !mine(f) && /case 'required':/.test(s) && /case 'integer':/.test(s)).map(([f]) => f)
for (const x of hand) console.log('مكتوبةٌ بيد:', x)
for (const x of second) console.log('مُحقِّقٌ آخر:', x)
for (const x of copies) console.log('نسخة:', x)
for (const x of [...new Set(twice)]) console.log('مكرَّرة:', x)
console.log(`duplicates: ${engine.size} صنفًا في المحرّك · نسخٌ خارجه ${copies.length} · قاعدةٌ تُطبَّق مرّتين ${new Set(twice).size} · ملفّاتٌ بقواعدَ مكتوبةٍ بيد ${hand.length} · مُحقِّقٌ غيرُ المحرّك ${second.length}`)
process.exit(twice.length ? 1 : 0)
