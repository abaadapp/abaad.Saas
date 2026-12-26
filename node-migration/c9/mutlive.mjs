// C9 — طفراتٌ على الخادم الحيّ في نسخة اختبار: شروطُ الملفّات تُرقَّم، ويُقلب واحدٌ منها بـ‎/__c9mut/:id‎، وتعود الملفّاتُ كما كانت مهما حدث.
//   live([...ملفّاتٌ تحت server/app], async ({ set, LIST }) => …)      set(-1) بلا طفرة ويعيد أرقامَ ما بلغه ما سبقها
import { spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { instrument } from './instrument.mjs'
import { N, OUT, POC } from './world.mjs'
const APP = resolve(POC, 'server/app'), ROUTES = resolve(POC, 'server/start/routes_c9.ts')
/** `edits`: تبديلاتٌ نصّيّة أخرى [ملفّ، من، إلى] تُركّب مع الترقيم */
///   gen: المولَّدُ كلُّه بنسخته المرقَّمة (R.mut) من المولِّد نفسه: الأرقامُ أرقامُ mutate.mjs
export async function live(files, work, edits = [], { gen = false } = {}) {
  const GEN = resolve(APP, 'website/front/generated'), HELD = resolve(OUT, 'generated.held')
  if (!existsSync(resolve(POC, '.slot'))) throw new Error('نسخةُ اختبارٍ (فتحة) فقط: يكتب على server/app')
  const LIST = [], paths = [...new Set([ROUTES, ...files.map((f) => resolve(APP, f)), ...edits.map(([f]) => resolve(APP, f))])], keep = new Map(paths.map((f) => [f, readFileSync(f, 'utf8')]))
  const back = () => { for (const [f, x] of keep) writeFileSync(f, x); if (gen && existsSync(HELD)) { rmSync(GEN, { recursive: true, force: true }); cpSync(HELD, GEN, { recursive: true }); rmSync(HELD, { recursive: true }) } }, restart = () => spawnSync('bash', ['servers.sh', 'restart-node'], { cwd: POC, encoding: 'utf8' })
  process.on('SIGTERM', () => { back(); process.exit(1) }); process.on('SIGINT', () => { back(); process.exit(1) })
  try {
    if (gen) {
      if (!existsSync(HELD)) cpSync(GEN, HELD, { recursive: true })
      const g = spawnSync('php', ['c9/gen/transpile.php', '--mutants', '--out', GEN], { cwd: POC, encoding: 'utf8' }); if (g.status) throw new Error(g.stdout.slice(-900))
      for (const [i, w] of Object.entries(JSON.parse(readFileSync(resolve(GEN, 'mutants.json'), 'utf8')))) LIST[Number(i)] = `${w} #${i}`
    }
    for (const f of files) writeFileSync(resolve(APP, f), instrument(f, keep.get(resolve(APP, f)), LIST))
    for (const [f, from, to] of edits) { const p = resolve(APP, f), t = readFileSync(p, 'utf8'); if (t.split(from).length !== 2) throw new Error(`${f}: «${from.slice(0, 60)}» ليس فيه مرّةً واحدة`); writeFileSync(p, t.replace(from, () => to)) }
    const src = keep.get(ROUTES), hook = 'registerFromManifest(ROUTES)\n'
    if (src.split(hook).length !== 2) throw new Error('routes_c9.ts تبدّل')
    writeFileSync(ROUTES, "const G = globalThis as any\nG.__c9hits = new Set(); G.__c9id = -1; G.__c9drop = ''\n" + (gen ? "const CORE = await import('../app/runtime/core.js')\nG.__c9hits = CORE.hits; Object.defineProperty(G, '__c9id', { set: (v) => CORE.setMut(v), get: () => -1, configurable: true })\n" : '') + "G.__c9 = (i: number, x: any) => { G.__c9hits.add(i); return i === G.__c9id ? !x : x }\n// طلبُ التحكّم يمرّ بلا طفرةٍ ولا يُعدّ ما بلغه، ولو كانت الطفرةُ في الوسيط الذي يعبره\n(await import('node:diagnostics_channel')).subscribe('http.server.request.start', ({ request, response }: any) => { const m = /^\\/__c9mut\\/(-?\\d+)$/.exec(request.url); if (!m) return; request.__c9 = [...G.__c9hits]; G.__c9id = -1; response.on('finish', () => { G.__c9hits.clear(); G.__c9id = Number(m[1]) }) })\n" + src.replace(hook, hook + "router.get('/__c9mut/:id', ({ request }: any) => request.request.__c9)\nrouter.get('/__c9drop/:what', ({ params }: any) => { G.__c9drop = decodeURIComponent(params.what); return G.__c9drop })\n"))
    restart()
    const get = async (p) => { const r = await fetch(N + p); if (r.status !== 200) throw new Error(`${p}: ${r.status} ${(await r.text()).slice(0, 300)}`); return r }
    const HITS = resolve(OUT, 'hits'); writeFileSync(HITS, ''); process.env.C9_HITS = HITS
    const set = async (i) => { const a = await (await get(`/__c9mut/${i}`)).json(), b = readFileSync(HITS, 'utf8').split(' ').filter(Boolean).map(Number); if (b.length) writeFileSync(HITS, ''); process.env.C9_MUT = String(i); return [...new Set([...a, ...b])] }, drop = async (w) => (await get(`/__c9drop/${encodeURIComponent(w || '-')}`)).text()
    // وصلاتٌ محفوظةٌ إلى الخادم السابق تسقط أوّلَ مرّة
    for (let i = 0; ; i++) { try { await set(-1); break } catch (e) { if (i > 40) throw e; await new Promise((r) => setTimeout(r, 250)) } }
    return await work({ set, drop, LIST })
  } finally { back(); restart(); for (let i = 0; i < 40; i++) { try { await fetch(N + '/login', { redirect: 'manual' }); break } catch { await new Promise((r) => setTimeout(r, 250)) } } }
}
/** حالاتٌ [{name, go}] ومقارِن؛ كلُّ شرطٍ بلغته حالةٌ يُقلب وتُعاد حالاتُه الأدقُّ أوّلًا حتّى تتبدّل نتيجةٌ ثابتة */
export async function hunt({ set, LIST }, cases, same, { limit = 60, only = '.', skip = () => false, keep = null, prefer = null, note = () => {} } = {}) {
  const base = [], by = new Map(), weight = []; let shaky = 0
  await set(-1)
  for (const [i, c] of cases.entries()) { await set(-1); base[i] = await c.go(); const hs = await set(-1); weight[i] = hs.length; for (const h of hs) (by.get(h) ?? by.set(h, []).get(h)).push(i) }
  const firm = []; for (const [i, c] of cases.entries()) { const r = await c.go(); firm[i] = same(r, base[i]); if (!firm[i]) { shaky++; note(`غيرُ ثابتة: ${c.name}`, r, base[i]) } }
  const alive = [], tried = [...by].filter(([m]) => LIST[m] !== undefined && !skip(m) && new RegExp(only).test(LIST[m]))
  for (const [m, xs] of tried.sort((a, b) => a[0] - b[0])) {
    let dead = false
    const near = xs.filter((k) => firm[k]).sort((a, b) => weight[a] - weight[b]), want = prefer?.(LIST[m]), first = want ? near.filter((k) => want.test(cases[k].name)) : []
    for (const i of [...first, ...near.filter((k) => !first.includes(k)).slice(0, limit)]) {
      await set(m); let got; try { got = await cases[i].go() } catch (e) { got = { broke: String(e) } } await set(-1)
      if (!same(got, base[i]) && same(await cases[i].go(), base[i])) { dead = true; break }
    }
    if (!dead) alive.push(`${LIST[m]} (${xs.length})`); if (keep) appendFileSync(keep, JSON.stringify({ m, dead, n: xs.length }) + '\n')
  }
  return { hit: tried.length, killed: tried.length - alive.length, alive, missed: LIST.filter((_, i) => !by.has(i)), cases: cases.length, shaky }
}
