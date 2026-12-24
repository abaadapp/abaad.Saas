// C8 — أتبلغ سيناريوهاتُنا كلَّ سياسة؟ تطابقُ النظامين والسياسةُ مشغَّلة لا يثبت شيئًا إن لم تغيّر جوابًا. والسياسةُ تُختم على البيعة لحظةَ بيعها، فلا يكفي إطفاؤها بعد البذر:
// c8/policies.mjs --only=each يبذر القاعدةَ لكلّ سياسةٍ وهي (وما يعتمد عليها) مطفأة، ويشغّل هنا العيّنةَ نفسها على النظامين.
//   --dump=FILE   يقيس Node أمام Laravel ويحفظ جوابَ Laravel        --compare=DIR   يقارن ما حُفظ: ‎on1‎ و‎on2‎ (بذرتان متطابقتان) شاهدُ الضجيج، وما افترقتا فيه لا يُعدّ أثرًا
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const flag = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v)
if (flag('compare')) {
  const dir = flag('compare'), load = (n) => JSON.parse(readFileSync(resolve(dir, `${n}.json`), 'utf8')), a = load('on1'), b = load('on2')
  const keys = (x, y) => [...new Set([...Object.keys(x ?? {}), ...Object.keys(y ?? {})])].filter((k) => x?.[k] !== y?.[k])
  const noise = Object.fromEntries(Object.keys(a).map((n) => [n, new Set(keys(a[n], b[n]))])), none = []
  console.log(`شاهدُ الضجيج: ${Object.values(noise).filter((s) => s.size).length} من ${Object.keys(a).length} سيناريو يفترق بين بذرتين متطابقتين: ${[...new Set(Object.values(noise).flatMap((s) => [...s]))].join('، ')}`)
  for (const f of readdirSync(dir).filter((f) => f.startsWith('no-')).sort()) {
    const k = f.slice(3, -5), c = load(f.slice(0, -5)), hit = Object.keys(a).map((n) => [n, keys(a[n], c[n]).filter((t) => !noise[n].has(t))]).filter(([, t]) => t.length)
    if (!hit.length) none.push(k)
    console.log(`${hit.length ? 'أثرُها ظاهر' : 'لا أثر    '}  ${k}: ${hit.length} سيناريو${hit.slice(0, 3).map(([n, t]) => ` · ${n} (${t.join('، ')})`).join('')}`)
  }
  console.log(`[c8] أثرُ كلّ سياسة — ما لا أثرَ له في سيناريوهاتنا: ${none.join('، ') || 'لا شيء'}`); process.exit(0)
}
const { loose, print, run } = await import('./runner.mjs'), { default: scenarios, actorsOf } = await import('./scenarios.mjs'), { id, world } = await import('./world.mjs')
/** كلُّ نونٍ من كلّ قسم؛ وما يضبط السياسةَ بنفسه أو يتزامن لا يُحكم به */
const EVERY = { 'boutique/': 6, 'cod/': 5, 'cancel/': 4, 'edit/': 4, 'status/': 6 }
const pick = (id) => Object.entries(EVERY).flatMap(([p, n]) => scenarios(id).filter((d) => d.name.startsWith(p) && !d.anyOrder && !d.node && !d.steps.some((s) => s.parallel) && !/accounting_policy/.test(String(d.before ?? ''))).filter((_, i) => i % n === 0))
const out = {}; let bad = 0
await world(actorsOf(pick({})), async () => {
  for (const def of pick(id)) {
    const r = await run(def); if (!r.ok) { bad++; print(r) }
    out[def.name] = { 'الردود': JSON.stringify(r.laravel.replies.map((x) => [x.status, x.location])), 'الجلسة': JSON.stringify(sorted(r.laravel.sessions)), ...Object.fromEntries(Object.entries(loose(sorted(r.laravel.rows))).map(([t, d]) => [t, JSON.stringify(d)])) }
  }
})
writeFileSync(flag('dump'), JSON.stringify(out))
console.log(`${bad ? 'FAIL' : 'PASS'}  [c8] ${flag('dump').split('/').pop()} — ${Object.keys(out).length} سيناريو، ${bad} مختلف`)
process.exit(bad ? 1 : 0)
