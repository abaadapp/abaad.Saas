// C11 — صفحاتُ القراءة: كلُّ فاعلٍ × لغتان × معرّفات (متجره، جاره، غائب) × استعلامات. كلُّ الخصائص بعمق عدا auto/known-gaps.json؛ والمرفقاتُ بايتًا ببايت.
//   node c11/pages.mjs [--only نمط] [--actors a,b] [--full: اللغتان × الصيغتان معًا بدل عربيّة/HTML وإنجليزيّة/XHR]
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { compareResponses, gaps, sha } from '../auto/lib.mjs'
import { unzip } from '../c2/unzip.mjs'
import { canon } from './canon.mjs'
import { DEEP, pages, WIDE, SPEND, visits } from './pages_list.mjs'
import { headerDiffs, SHARED_SEEN } from './runner.mjs'
import { actor, fetchPage, id, L, N, OUT, q, world } from './world.mjs'
const opt = (f) => { const i = process.argv.indexOf(f); return i > 0 ? process.argv[i + 1] : null }
const only = new RegExp(opt('--only') ?? '.'), FULL = process.argv.includes('--full')
const wanted = opt('--actors')?.split(',')
let n = 0; const bad = [], gp = gaps(), kinds = {}, why501 = {}
const actors = [...DEEP, ...SPEND, ...WIDE].filter((a) => !wanted || wanted.includes(a))
await world([...actors, ...actors.filter((a) => a === 'super').map((a) => 'node:' + a)], async () => {
  // فرزٌ بلا كاسر تعادل (C11-4) يتبع خطّةَ القاعدة: تنظيفٌ تلقائيٌّ بين طلب Laravel وطلب Node يبدّلها. فتُثبَّت الإحصاءات قبل المقارنة، ولا كتابةَ بعدها تستدعيه
  await q('vacuum analyze')
  const { plain, queries } = pages(id, only), orig = await q('select id, locale from users')
  for (const locale of ['ar', 'en']) {
    await q('update users set locale = $1', [locale])
    const one = async (who) => {
      const jar = who === 'guest' ? null : await actor(who), node = who === 'super' ? await actor('node:super') : jar // وميضُ المنع يُستهلك في الطلب التالي
      for (const path of (DEEP.includes(who) || SPEND.includes(who) ? [...plain, ...queries] : plain).filter((p) => visits(who, p))) for (const xhr of [false, true]) {
        if (!FULL && xhr !== (locale === 'en')) continue
        const a = canon(await fetchPage(L, jar, path, { xhr })), b = canon(await fetchPage(N, node, path, { xhr }))
        n++
        if (b.notPorted) (why501[decodeURIComponent(b.notPorted).replace(/\d+/g, '#')] ??= 0, why501[decodeURIComponent(b.notPorted).replace(/\d+/g, '#')]++)
        const diffs = compareResponses(a, b, gp).diffs.filter((d) => !d.path.startsWith('header.')) // الترويساتُ كلُّها في headerDiffs
        for (const d of headerDiffs(a, b)) diffs.push({ ...d, path: 'ترويسة ' + d.path })
        if (/xlsx/.test(path) && a.status === 200) {
          diffs.splice(0, diffs.length, ...diffs.filter((d) => d.path !== 'body-html'))
          const parts = await Promise.all([[L, jar], [N, node]].map(async ([base, j]) => [...unzip(Buffer.from(await (await fetch(base + path, { headers: { Cookie: j.ck() } })).arrayBuffer()))].map(([k, v]) => [k, v.replace(/\d{4}-\d\d-\d\dT[\d:]+\+04:00/g, '«now»')])))
          parts[0].forEach(([k, v], i) => { const w = parts[1][i]; if (k !== w?.[0] || v !== w[1]) { let at = 0; while (v[at] === w?.[1]?.[at]) at++; diffs.push({ path: 'xlsx ' + k, laravel: v.slice(Math.max(0, at - 40), at + 120), node: w?.[1]?.slice(Math.max(0, at - 40), at + 120) }) } })
        }
        if (/attachment|receipt-file/.test(path) && a.status === 200 && sha(a.text) !== sha(b.text)) diffs.push({ path: 'bytes', laravel: a.bytes, node: b.bytes })
        if (/attachment|receipt-file/.test(path) && a.status === 200) for (const h of ['content-type', 'content-disposition', 'x-content-type-options']) if (a.headers?.[h] !== b.headers?.[h]) diffs.push({ path: h, laravel: a.headers?.[h], node: b.headers?.[h] })
        if (a.status === 422) diffs.splice(0, diffs.length, ...diffs.filter((d) => d.path !== 'body-html')) // صفحةُ APP_DEBUG في المرجع
        if (a.status === 302 && jar) await fetchPage(L, jar, '/admin/suppliers') // وميضُ التحويل لا يُترك للصفحة التالية
        if (diffs.length) bad.push({ who, locale, path, xhr, diffs: diffs.slice(0, 5) })
      }
    }
    const all = ['guest', ...actors]
    for (let i = 0; i < all.length; i += 6) await Promise.all(all.slice(i, i + 6).map(one))
  }
  for (const u of orig) await q('update users set locale = $2 where id = $1', [u.id, u.locale])
})
for (const b of bad) for (const d of b.diffs) (kinds[`${b.path.replace(/\d+/g, '#').replace(/\?.*/, '')} ${d.path.replace(/\[\d+\]/g, '[]')}`] ??= []).push({ who: b.who, locale: b.locale, path: b.path, ...d })
for (const [k, v] of Object.entries(kinds).slice(0, 40)) console.log(`  ✗ ${v.length}× ${k}`, JSON.stringify(v[0]).slice(0, 500))
for (const [k, v] of Object.entries(why501)) console.log(`  501 ${v}× ${k}`)
for (const [why, k] of SHARED_SEEN) console.log(`NOTE  ترويسةٌ من الطبقة المشتركة — ${why}: ${k} ردًّا`)
writeFileSync(resolve(OUT, 'pages.json'), JSON.stringify(bad, null, 1))
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c11] الصفحات — ${n} مقارنة، ${bad.length} مختلفة`)
process.exit(bad.length ? 1 : 0)
