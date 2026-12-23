// C9 — طفراتُ ما كُتب بيد (server/app/website/*.ts): كلُّ if وثلاثيّةٍ تُقلب في الخادم الحيّ برقمها، وتُعاد السيناريوهاتُ والصفحاتُ التي بلغتها على Node وحده؛ يجب أن يتبدّل شيءٌ ممّا قورن بـLaravel.
// يعمل على نسخة الاختبار وحدها: يجهّز الملفّات ثمّ يعيدها.   node c9/mutate_hand.mjs [--only ملفّ] [--tries 3] [--scenarios بادئة]
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { compareResponses, gaps } from '../auto/lib.mjs'
import { alike, side } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { actor, fetchPage, id, N, OUT, POC, state, stub, world } from './world.mjs'
import { GOOGLE } from './google_stub.mjs'
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d }, only = new RegExp(arg('only', '.')), TRIES = Number(arg('tries', 1)), t0 = Date.now()
if (!existsSync(resolve(POC, '.slot'))) throw new Error('نسخةُ اختبارٍ (فتحة) فقط: يكتب على server/app/website')
const ts = createRequire(resolve(POC, 'server/package.json'))('typescript'), DIR = resolve(POC, 'server/app/website'), ROUTES = resolve(POC, 'server/start/routes_c9.ts')
const files = readdirSync(DIR).filter((f) => f.endsWith('.ts') && !['constants.ts', 'html_entities.ts', 'json.ts', 'ribbon_texts.ts'].includes(f) && only.test(f)), keep = new Map([ROUTES, ...files.map((f) => resolve(DIR, f))].map((f) => [f, readFileSync(f, 'utf8')])), LIST = []
for (const f of files) {
  const src = keep.get(resolve(DIR, f)), tree = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true), cuts = []
  const visit = (n) => { const c = ts.isIfStatement(n) ? n.expression : ts.isConditionalExpression(n) ? n.condition : null; if (c) { const at = LIST.push(`${f}:${tree.getLineAndCharacterOfPosition(c.getStart()).line + 1} ${c.getText().slice(0, 90)}`) - 1; cuts.push([c.getStart(), `(globalThis as any).__c9(${at}, `], [c.getEnd(), ')']) } ts.forEachChild(n, visit) }
  visit(tree)
  let out = src; for (const [at, x] of cuts.map((c, i) => [...c, i]).sort((a, b) => b[0] - a[0] || (b[1] === ')' ? 1 : 0) - (a[1] === ')' ? 1 : 0) || b[2] - a[2])) out = out.slice(0, at) + x + out.slice(at)
  writeFileSync(resolve(DIR, f), out)
}
writeFileSync(ROUTES, `const G = globalThis as any\nG.__c9hits = new Set(); G.__c9id = -1\nG.__c9 = (i: number, x: any) => { G.__c9hits.add(i); return i === G.__c9id ? !x : x }\n` + keep.get(ROUTES).replace("registerFromManifest(ROUTES)\n", "registerFromManifest(ROUTES)\nrouter.get('/__c9mut/:id', ({ params }: any) => { const h = [...G.__c9hits]; G.__c9hits.clear(); G.__c9id = Number(params.id); return h })\n"))
const restart = () => spawnSync('bash', ['servers.sh', 'restart-node'], { cwd: POC, encoding: 'utf8' })
const set = async (i) => (await fetch(`${N}/__c9mut/${i}`)).json()
/** ‎--again‎: ناجو المرّة السابقة وحدهم، بكلّ حالةٍ تبلغهم لا بعيّنة */
const RESULT = resolve(OUT, `mutants_hand${arg('only', '').replace(/\W+/g, '_')}.json`), AGAIN = process.argv.includes('--again') ? new Set(JSON.parse(readFileSync(RESULT, 'utf8')).alive.map((x) => x.replace(/ \(\d+\)$/, ''))) : null
let code = 1
process.on('SIGTERM', () => { for (const [f, x] of keep) writeFileSync(f, x); process.exit(1) })
try {
  restart(); await set(-1)
  const all = (i) => scenarios(i).filter((d) => !/^(checkout|wa|pre|contact)\//.test(d.name) && !d.steps.some((s) => s.parallel) && d.name.startsWith(arg('scenarios', '')))
  const PAGES = ['/admin/marketing', '/admin/marketing/loyalty', '/admin/marketing/loyalty?period=year&year=2024', '/admin/marketing/coupons', '/admin/marketing/reviews', '/admin/marketing/reviews?q=a&status=x&rating=5&sort=rating&dir=asc&page=2', '/admin/marketing/reviews?status[]=x&rating[]=5', '/admin/marketing/seo', '/admin/integrations/google', '/admin/integrations/google-business', '/admin/integrations/google-business?stars=5&unanswered=1', ...['', '/editor', '/pages', '/design', '/domain', '/settings', '/shop', '/seo', '/seo/store', '/legal', '/products'].map((p) => '/admin/website' + p)], WHO = ['admin_a', 'admin_b', 'admin_e', 'c9_web', 'c9_bound']
  let hit = 0, killed = 0, cases = 0, wobbly = 0; const alive = [], reached = new Set()
  await world([...new Set([...actorsOf(all({})), ...WHO])], async () => {
    const page = async (p, who) => { const r = await fetchPage(N, await actor(who), p, { xhr: true }); return { page: r } }, gp = gaps()
    const runs = [...PAGES.flatMap((p) => WHO.map((w) => ({ get: true, go: () => page(p, w) }))), ...all(id).map((d) => ({ go: () => side(N, d) }))]
    const strip = (x) => JSON.parse(JSON.stringify(x, (k, v) => (['ms', 'bytes', 'text', 'time', 'ago', 'now', 'checked_at', 'last_sync_at'].includes(k) ? undefined : typeof v === 'string' ? v.replace(/\b\w{40}\b/g, '«r»').replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?=\+04:00)/g, '«t»') : v)))
    const base = [], by = new Map()
    // الحالةُ الأدقّ أوّلًا: ما بلغ شروطًا أقلّ أقربُ إلى أن يكشف الشرط
    const weight = []
    await state.restoreBaseline(); await stub(GOOGLE)
    for (const [i, r] of runs.entries()) { await set(-1); base[i] = strip(await r.go()); const hs = await set(-1); weight[i] = hs.length; for (const h of hs) (by.get(h) ?? by.set(h, []).get(h)).push(i) }
    cases = runs.length
    await state.restoreBaseline(); await stub(GOOGLE)
    const same = (a, b) => (a.page && b.page ? !compareResponses({ ...a.page, text: '' }, { ...b.page, text: '' }, gp).diffs.length : alike(a, b))
    const shaky = new Set(); for (const [i, r] of runs.entries()) if (r.get && !same(strip(await r.go()), base[i])) shaky.add(i)
    const order = [...by].filter(([m]) => !AGAIN || AGAIN.has(LIST[m])).sort((a, b) => a[0] - b[0])
    for (const [m, xs] of order) {
      reached.add(m); hit++
      const use = [...xs.filter((i) => runs[i].get && !shaky.has(i)).slice(0, AGAIN ? 99 : TRIES * 3), ...xs.filter((i) => !runs[i].get).sort((a, b) => weight[a] - weight[b])], step = AGAIN ? 1 : Math.max(1, Math.ceil(use.length / (TRIES * 4))); let dead = false
      for (let j = 0; j < use.length && !dead; j += step) { await set(m); let got; try { got = strip(await runs[use[j]].go()) } catch (e) { got = { broke: String(e) } } await set(-1); if (!same(got, base[use[j]])) { if (runs[use[j]].get) dead = true; else { const again = strip(await runs[use[j]].go()); if (!same(got, again)) dead = true; else { wobbly++; base[use[j]] = again } } /* الأساسُ يبتعد زمنُه («قبل كذا دقيقة»): يُقاس بجوارها */ } }
      if (hit % 25 === 0) writeFileSync(resolve(OUT, 'mutants_hand.progress'), `${hit}/${order.length} قُتل ${killed} · ${((Date.now() - t0) / 1000).toFixed(0)}ث`)
      if (dead) killed++; else alive.push(LIST[m] + ` (${xs.length})`)
    }
  })
  const missed = LIST.filter((_, i) => !reached.has(i))
  writeFileSync(RESULT, JSON.stringify({ alive, missed }, null, 1))
  console.log(`PASS  [c9] طفراتُ المكتوب بيد — ${killed}/${hit} قُتلت · ${alive.length} نجت · ${missed.length} من ${LIST.length} لم تبلغه حالة · ${cases} حالة (${wobbly} مرّةً تذبذبت) · ${((Date.now() - t0) / 1000).toFixed(0)}ث`); code = 0
} catch (e) { console.log(e) } finally { for (const [f, x] of keep) writeFileSync(f, x); restart() }
process.exit(code)
