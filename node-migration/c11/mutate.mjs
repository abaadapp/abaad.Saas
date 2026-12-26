// C11 — الطفرات: كلُّ شرطٍ وعاملِ حسابٍ وعمودٍ مكتوبٍ ونداءٍ وعزلِ متجرٍ في server/app/purchases يُفسَد وحده، ويجب أن يكشفه سيناريو أو صفحة.
//   node c11/mutate.mjs [--part 0/2] [--only <نمطُ ملفّ>] [--line n] [--defs <نمطُ اسم السيناريو>: ما يكفي ملفّاتٍ بعينها] [--left: ما بقي في results/mutants-left.json على كلّ ما يمرّ به] [--left --pages: ما بقي على كلّ صفحةٍ وفاعل] [--left --locks: ما بقي على السيناريوهات المتزامنة] [--locks: نزعُ الأقفال وحده على السيناريوهات المتزامنة، ثلاثًا لكلٍّ]      (نسخةُ اختبارٍ وحدها؛ يعيد الملفّات والخادم كما كانا)
// حكمُ Laravel يُحسب مرّةً لكلّ سيناريو، ثمّ يُعاد Node وحده بكلّ طفرةٍ على ما يمرّ بها من سيناريوهات حتى يختلف.
import { execSync, spawn, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, openSync, readFileSync, readlinkSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { instrument } from './instrument.mjs'
import { compare, NODE, side } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { reads } from './reads.mjs'
import { everyPage } from './pages_list.mjs'
import { id, L, N, OUT, POC, rewind, world } from './world.mjs'
// الجزءُ من نصّ الطفرة لا من رقمها: الرقمُ يتبدّل بتبدّل أيّ ملفّ، فتسقط طفراتٌ بين جزأين شُغّلا على نسختين
const share = (m) => [...`${m.file}:${m.kind}:${m.text}:${m.to}`].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % parts
const opt = (f, d) => { const i = process.argv.indexOf(f); return i > 0 ? process.argv[i + 1] : d }
const [part, parts] = opt('--part', '0/1').split('/').map(Number), only = new RegExp(opt('--only', '.')), DEFS = new RegExp(opt('--defs', '.'))
const PAGES = process.argv.includes('--pages'), LOCKS = process.argv.includes('--locks'), LINE = opt('--line', null), LEFT = process.argv.includes('--left') && new Set(JSON.parse(readFileSync(resolve(OUT, 'mutants-left.json'))).map((m) => `${m.file}:${m.kind}:${m.text}:${m.to}`))
const DIR = resolve(POC, 'server/app/purchases'), KEEP = resolve(OUT, 'purchases-original'), PORT = process.env.ABAAD_NODE_PORT ?? 3333
if (existsSync('/home/user') && DIR.startsWith('/home/user')) throw new Error('هذه نسخةُ العمل لا نسخةُ الاختبار')
// طفرةٌ تُعلّق الخادمَ يُعاد معها: طلباتٌ متزامنةٌ في الطريق تنقطع بعد أن حُكم على أختها، فلا يُسقط انقطاعُها الأداة
process.on('unhandledRejection', (e) => { if (e?.message !== 'fetch failed') { console.error(e); process.exit(1) } console.log(`# طلبٌ انقطع بإعادة الخادم: ${e.cause?.code}`) })
const mine = () => execSync('pgrep -u "$(id -u)" node; pgrep -u "$(id -u)" MainThread; true', { encoding: 'utf8' }).split('\n').filter(Boolean).filter((p) => { try { return readlinkSync(`/proc/${p}/cwd`).startsWith(resolve(POC, 'server')) && /ace|bin\/server/.test(readFileSync(`/proc/${p}/cmdline`, 'utf8')) } catch { return false } })
async function restart() {
  for (const p of mine()) try { process.kill(Number(p), 'SIGKILL') } catch { /* انتهى */ }
  while (mine().length) await new Promise((r) => setTimeout(r, 50))
  const log = openSync(resolve(POC, 'results/adonis-serve.log'), 'w')
  spawn('node', ['ace', 'serve'], { cwd: resolve(POC, 'server'), detached: true, stdio: ['ignore', log, log], env: { ...process.env, PORT: String(PORT), T4_SESSION_OWNER: 'laravel', T5_PHP_UPLOAD_MAX_FILESIZE: '2M', T5_PHP_POST_MAX_SIZE: '8M' } }).unref()
  for (let i = 0; i < 200; i++) { if ((await fetch(`http://127.0.0.1:${PORT}/admin/suppliers`, { method: 'POST' }).catch(() => null))?.status === 419) return true; await new Promise((r) => setTimeout(r, 100)) }
  throw new Error('لم يُقلع الخادم: ' + readFileSync(resolve(POC, 'results/adonis-serve.log'), 'utf8').slice(-1500))
}
rmSync(KEEP, { recursive: true, force: true }); cpSync(DIR, KEEP, { recursive: true })
const t0 = Date.now(), secs = () => Math.round((Date.now() - t0) / 1000), survived = [], untouched = []; let killed = 0, flaky = 0, dirty = true, list = []
try {
  const sites = instrument(DIR)
  await restart()
  await world(actorsOf(PAGES ? everyPage({}) : [...scenarios({}), ...reads({})]), async () => {
    const defs = PAGES ? everyPage(id) : [...reads(id), ...scenarios(id)].filter((d) => (d.steps.some((s) => s.parallel) && !d.held) === LOCKS && DEFS.test(d.name)), at = new Map()
    let run = 0
    for (const d of defs) {
      d.l = await side(L, d)
      NODE.headers = { 'x-c11-mutant': '0', 'x-c11-run': String(++run) }
      const r = compare(d, d.l, await side(N, d))
      if (!r.ok) throw new Error('يختلف قبل أيّ طفرة: ' + d.name + ' ' + JSON.stringify(r.diffs).slice(0, 600))
      for (const h of await (await fetch(`${N}/admin/suppliers`, { headers: { 'x-c11-hits': '1' } })).json()) at.set(h, [...(at.get(h) ?? []), d])
    }
    console.log(`# ${defs.length} سيناريو وصفحة، ${sites.length - 1} طفرة، ${secs()}s`)
    list = sites.map((s, n) => ({ ...s, n })).slice(1).filter((s) => only.test(s.file) && share(s) === part && (!LEFT || LEFT.has(`${s.file}:${s.kind}:${s.text}:${s.to}`)) && (!LINE || s.line === Number(LINE)) && (!LOCKS || LEFT || (/lock/i.test(s.text) && s.kind === 'نداء')))
    const day = () => new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10), began = day()
    for (const m of list) {
      if (day() !== began) throw new Error('انقلب يومُ مسقط أثناء التشغيل: الأحكامُ بعده باطلة — أعد التشغيل')
      const all = at.get(m.n) ?? []
      if (!all.length) { untouched.push(m); continue }
      // القراءاتُ أسرع، ثمّ كتاباتٌ متفرّقةٌ من كلّ باب؛ أربعون موزَّعةٌ أوّلًا، ثمّ كلُّ ما بقي ممّا يمرّ بها
      const few = all.filter((_, i) => i % Math.ceil(all.length / 40) === 0), pick = LOCKS ? [...all, ...all, ...all] : [...few, ...all.filter((d) => !few.includes(d))]
      let dead = null
      for (const d of pick) {
        NODE.headers = { 'x-c11-mutant': String(m.n), 'x-c11-run': 'm' }
        // طفرةٌ لا يعود معها الردّ (اتّصالٌ لا يُردّ إلى المجمّع): قُتلت، والخادمُ يُعاد
        const shot = async () => {
        let timer; const late = new Promise((r) => { timer = setTimeout(() => r({ ok: false, hung: true }), 15000) })
        // القراءةُ لا تعيد القاعدة بنفسها: ما كتبته طفرةٌ قبلها يُمحى أوّلًا وإلّا عُدَّ قتلًا
        if (d.read && dirty) { await rewind(); dirty = false }
        if (!d.read) dirty = true
        const work = side(N, d).then((n) => compare(d, d.l, n), () => ({ ok: false })), r = await Promise.race([work, late]); clearTimeout(timer)
        if (r.hung) { await restart(); await work }
        return r }
        let r = await shot()
        // القتلُ يُعاد ليُعتمد: سيناريو يختلف مرّةً ولا يعود يختلف متقلّبٌ لا قاتل (والمتزامنُ توقيتُه يقرّر، فله ثلاثُ محاولات)
        if (!r.ok && !LOCKS) { const first = r; r = await shot(); if (r.ok) { flaky++; console.log(`متقلّب «${d.name}» مع ${m.file}:${m.line}: ${JSON.stringify(first.diffs ?? first).slice(0, 1200)}`) } }
        if (!r.ok) { dead = d.name; break }
      }
      if (dead) { killed++; if (LINE || LOCKS || LEFT) console.log(`قُتلت ${m.file}:${m.line} [${m.kind}] «${m.text}» ⇒ ${m.to} بـ«${dead}»`) }
      else { survived.push({ ...m, by: pick.length }); console.log(`نجت  ${m.file}:${m.line} [${m.kind}] «${m.text}» ⇒ ${m.to} (${pick.length} من ${all.length})`) }
    }
  })
} finally {
  cpSync(KEEP, DIR, { recursive: true }); await restart()
}
writeFileSync(resolve(OUT, `mutants-${LOCKS ? (LEFT ? 'race' : 'locks') : (PAGES ? 'pages-' : LEFT ? 'last-' : '') + part}.json`), JSON.stringify({ total: list.length, killed, survived, untouched, ...(LOCKS ? { list } : {}) }, null, 1))
console.log(`[c11] الطفرات ${part}/${parts} — ${list.length}: قُتلت ${killed}، ناجية ${survived.length}، لم يبلغها سيناريو ${untouched.length}، متقلّب ${flaky} — ${secs()}s`)
process.exit(0)
