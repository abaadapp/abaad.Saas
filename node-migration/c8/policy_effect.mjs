// C8 — أتبلغ سيناريوهاتُنا كلَّ سياسة؟ تطابقُ النظامين والسياسةُ مشغَّلة لا يثبت شيئًا إن لم تغيّر جوابًا. فلكلّ سياسةٍ: Laravel والثلاث عشرة مشغَّلة ⇄ Laravel وهي وحدها مطفأة،
// حتّى يفترق سيناريو في صفوفه أو ردّه؛ ثمّ يُقاس Node على السيناريو نفسه وهي مطفأة (خليطٌ لا تبلغه الجولةُ الكاملة). وما لا يفترق عليه شيءٌ يُسمّى ولا يُدّعى.
//   يُنادى من c8/policies.mjs داخل نسخته المعزولة   [--hits=2]
import { loose, print, run, side } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, world } from './world.mjs'
const L = `http://127.0.0.1:${process.env.ABAAD_LARAVEL_PORT ?? 8000}`, KEYS = process.env.C8_POLICIES.split(',')
const HITS = Number(process.argv.find((a) => a.startsWith('--hits='))?.slice(7) ?? 2)
// ما يحمل مالًا أو مخزونًا أو قطعةَ بوتيك
const pick = (id) => ['boutique/', 'journey/', 'cod/', 'cancel/', 'edit/', 'status/', 'question/'].flatMap((p) => scenarios(id).filter((d) => d.name.startsWith(p) && !d.anyOrder && !d.node && !d.steps.some((s) => s.parallel)))
const off = (d, key) => ({ ...d, name: `${d.name} — بلا ${key}`, before: [`delete from settings where key = 'accounting_policy.${key}'`, ...[d.before ?? []].flat()] })
/** ما يُقارَن: حالاتُ الردود ورسائلُ الجلسة وصفوفُ كلّ جدول، بترتيبٍ ثابت (ترتيبُ الجداول والأعمدة يتبدّل بين تشغيلين) ومعرّفاتٍ مُسقطة */
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v)
const parts = (r) => ({ 'الردود': JSON.stringify(r.replies.map((x) => [x.status, x.location])), 'الجلسة': JSON.stringify(sorted(r.sessions)), ...Object.fromEntries(Object.entries(loose(sorted(r.rows))).map(([t, d]) => [t, JSON.stringify(d)])) })
const differ = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k])
// الشاهدُ السلبيّ: مفتاحٌ لا سياسةَ له؛ أيُّ أثرٍ «له» خللٌ في هذا الفحص نفسِه
const CONTROL = 'c8_no_such_policy', hits = Object.fromEntries([...KEYS, CONTROL].map((k) => [k, []])), until = Date.now() + 40 * 60e3
let bad = 0, n = 0, noisy = 0, controls = 0
await world(actorsOf(pick({})), async () => {
  for (const def of pick(id)) {
    const left = KEYS.filter((k) => hits[k].length < HITS)
    if (!left.length || Date.now() > until) break
    // سيناريو يضبط السياسةَ بنفسه لا يُحكم به
    if (/accounting_policy/.test(String(def.before ?? ''))) continue
    const on = parts(await side(L, def)); n++
    // سيناريو لا يستقرّ على نفسه لا يُحكم به
    if (differ(on, parts(await side(L, def))).length) { noisy++; continue }
    if (controls < 25) { controls++; if (differ(on, parts(await side(L, off(def, CONTROL)))).length) hits[CONTROL].push(def.name) }
    for (const k of left) {
      const what = differ(on, parts(await side(L, off(def, k))))
      if (!what.length || String(differ(on, parts(await side(L, off(def, k))))) !== String(what)) continue
      hits[k].push(`${def.name} (${what.join('، ')})`)
      const r = await run(off(def, k)); print(r); if (!r.ok) bad++
    }
  }
})
for (const k of KEYS) console.log(`${hits[k].length ? 'أثرُها ظاهر' : 'لا أثرَ لها في سيناريوهاتنا'}  ${k}: ${hits[k].join(' · ')}`)
console.log(`الشاهدُ السلبيّ: ${hits[CONTROL].length} أثرٍ لمفتاحٍ لا وجودَ له في ${controls} سيناريو؛ وما لا يستقرّ على نفسه: ${noisy}`)
bad += hits[CONTROL].length
console.log(`${bad ? 'FAIL' : 'PASS'}  [c8] أثرُ كلّ سياسة — ${KEYS.filter((k) => hits[k].length).length} من ${KEYS.length} غيّرت جوابَ Laravel في ${n} سيناريو، ${bad} مختلف عند Node`)
process.exit(bad ? 1 : 0)
