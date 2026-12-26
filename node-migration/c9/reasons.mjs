// C9 — كلُّ طفرةٍ نجت أو لم تُبلَغ في آخر تشغيلٍ لها سببٌ مكتوب في reasons.json، وإلّا سقط الفحص.   node c9/reasons.mjs
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { judgedByC16 } from './shared_c16.mjs'
const OUT = resolve(import.meta.dirname, 'results'), WHY = JSON.parse(readFileSync(resolve(import.meta.dirname, 'reasons.json'), 'utf8')), keys = Object.entries({ ...WHY.equivalent, ...WHY.raced, ...WHY.unreachable })
const read = (f) => (existsSync(resolve(OUT, f)) ? JSON.parse(readFileSync(resolve(OUT, f), 'utf8')) : null), bare = (x) => x.replace(/ \(\d+\)$/, ''), used = new Set()
const HAND = ['mutants_handmarketing_reviews_google_seo_ts_domains_outbound.json', 'mutants_handsite__legal_store_seo.json', 'mutants_handstore__s_catalog_schedule_storefront_base_throttle_controller_html.json'], VECTORED = ['store_parts.ts', 'schedule.ts', 'html.ts', 'storefront.ts', 'store_lists.ts', 'domains.ts', 'seo.ts', 'store_seo.ts', 'google_places.ts']
let bad = 0, total = 0
const judge = (name, list) => { const left = list.filter((x) => { const k = keys.find(([k]) => x.includes(k)); if (k) used.add(k[0]); return !k }); total += list.length; bad += left.length; console.log(`${left.length ? 'FAIL' : 'PASS'}  ${name} — ${list.length} باقية، ${left.length} بلا سبب`); left.forEach((x) => console.log('  ✗ ' + x)) }
const one = (name, f) => { const d = read(f); /* domains.ts يُحسب مع المكتوب بيد */ if (!d) { bad++; return console.log(`FAIL  ${name} — لم يُشغَّل (${f})`) } judge(name, [...d.alive, ...d.missed].map(bare).filter((x) => !x.startsWith('website/domains.ts'))) }
{ // المولَّد: كلُّ شرطٍ فيه. قتلته الحالاتُ في العمليّة (mutate.mjs) أو على الخادم الحيّ (mutate_live.mjs gen)، أو حُكم في نصّه نفسِه عند C16، وإلّا فسببٌ مكتوب
  const d = read('mutants.json'), live = existsSync(resolve(OUT, 'gen_live.jsonl')) ? readFileSync(resolve(OUT, 'gen_live.jsonl'), 'utf8').trim().split('\n').map((x) => JSON.parse(x)) : null
  if (!d?.names || !live) { bad++; console.log('FAIL  المولَّد — لم يُشغَّل') } else {
    const dead = new Set([...d.dead, ...live.filter((x) => x.dead).map((x) => x.m)]), rest = d.names.flatMap((n, i) => (dead.has(i) ? [] : [n])), mine = rest.filter((n) => !judgedByC16(n))
    console.log(`  المولَّد — ${d.names.length} شرطًا: ${dead.size} قُتلت، ${rest.length - mine.length} حُكم فيها عند C16 ‏(النصُّ واحدٌ حرفًا)، ${mine.length} لها أسبابُها أدناه`); judge('المولَّد', mine) } }
one('باب الواجهة', 'mutants_live_front.json'); one('الصور', 'mutants_images.json'); one('السقوف', 'mutants_throttle.json')
{ // المكتوبُ بيد: ما قتلته السيناريوهاتُ أو المتّجهات فقد قُتل. والصورُ والسقفُ لهما أداتاهما
  const h = HAND.map(read), v = read('mutants_vectors.json'); if (h.some((x) => !x) || !v) { bad++; console.log('FAIL  المكتوبُ بيد — دفعةٌ لم تُشغَّل') } else {
    const V = new Set([...v.alive, ...v.missed].map(bare)); judge('المكتوبُ بيد', [...new Set(h.flatMap((d) => [...d.alive, ...d.missed]).map(bare))].filter((x) => !/^(store_image|image_size|throttle)\.ts/.test(x) && (!VECTORED.some((f) => x.startsWith(f)) || V.has(x)))) } }
const g = read('mutants_live_guards.json'); if (g) judge('الحرّاس', g.alive.filter((x) => x !== 'plan GET admin.marketing.index')) // مفتوحةٌ لكلّ باقة في CheckPlanFeature
for (const [k] of keys) if (!used.has(k)) console.log(`  – سببٌ لم يعد له شرط: ${k}`)
console.log(`${bad ? 'FAIL' : 'PASS'}  [c9] أسبابُ الطفرات — ${total} باقية، ${bad} بلا سبب`); process.exit(bad ? 1 : 0)
