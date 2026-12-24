// C8 — أتبلغ سيناريوهاتُنا كلَّ سياسة؟ تطابقُ النظامين والسياسةُ مشغَّلة لا يثبت شيئًا إن لم تغيّر جوابًا. فلكلّ سياسةٍ: Laravel والثلاث عشرة مشغَّلة ⇄ Laravel وهي وحدها مطفأة،
// حتّى يفترق سيناريو في صفوفه أو ردّه؛ ثمّ يُقاس Node على السيناريو نفسه وهي مطفأة (خليطٌ لا تبلغه الجولةُ الكاملة). وما لا يفترق عليه شيءٌ يُسمّى ولا يُدّعى.
//   يُنادى من c8/policies.mjs داخل نسخته المعزولة   [--hits=2]
import { print, run, side } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, world } from './world.mjs'
const L = `http://127.0.0.1:${process.env.ABAAD_LARAVEL_PORT ?? 8000}`, KEYS = process.env.C8_POLICIES.split(',')
const HITS = Number(process.argv.find((a) => a.startsWith('--hits='))?.slice(7) ?? 2)
// ما يحمل مالًا أو مخزونًا أو قطعةَ بوتيك
const pick = (id) => ['boutique/', 'journey/', 'cod/', 'cancel/', 'edit/', 'status/', 'question/'].flatMap((p) => scenarios(id).filter((d) => d.name.startsWith(p) && !d.anyOrder && !d.node && !d.steps.some((s) => s.parallel)))
const off = (d, key) => ({ ...d, name: `${d.name} — بلا ${key}`, before: [`delete from settings where key = 'accounting_policy.${key}'`, ...[d.before ?? []].flat()] })
const seen = (r) => JSON.stringify([r.replies.map((x) => [x.status, x.location, x.text, x.json, x.page?.props]), r.sessions, r.rows])
const hits = Object.fromEntries(KEYS.map((k) => [k, []])), until = Date.now() + 25 * 60e3
let bad = 0, n = 0
await world(actorsOf(pick({})), async () => {
  for (const def of pick(id)) {
    const left = KEYS.filter((k) => hits[k].length < HITS)
    if (!left.length || Date.now() > until) break
    // سيناريو يضبط السياسةَ بنفسه لا يُحكم به
    if (/accounting_policy/.test(String(def.before ?? ''))) continue
    const on = seen(await side(L, def)); n++
    for (const k of left) {
      if (seen(await side(L, off(def, k))) === on) continue
      // جوابٌ لا يستقرّ على نفسه ليس أثرًا
      if (seen(await side(L, def)) !== on) break
      hits[k].push(def.name)
      const r = await run(off(def, k)); print(r); if (!r.ok) bad++
    }
  }
})
for (const k of KEYS) console.log(`${hits[k].length ? 'أثرُها ظاهر' : 'لا أثرَ لها في سيناريوهاتنا'}  ${k}: ${hits[k].join(' · ')}`)
console.log(`${bad ? 'FAIL' : 'PASS'}  [c8] أثرُ كلّ سياسة — ${KEYS.filter((k) => hits[k].length).length} من ${KEYS.length} غيّرت جوابَ Laravel في ${n} سيناريو، ${bad} مختلف عند Node`)
process.exit(bad ? 1 : 0)
