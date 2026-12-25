// C8 — طفراتُ القراءة: كلُّ «and» في SQL تصير «or»، وكلُّ ترتيبٍ يُقلب، وحدودٌ وشروطٌ مكتوبة بيد؛ ثمّ تُقارَن صفحاتٌ مختارة بجواب Laravel المحفوظ أوّل التشغيل.
//   node c8/mutate_pages.mjs [جزء من اسم الملفّ] [--shard=1/3]
import { execSync, spawn } from 'node:child_process'
import { mkdirSync, openSync, readFileSync, readlinkSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { compareResponses, gaps } from '../auto/lib.mjs'
import { state } from '../c4/world.mjs'
import { actor, fetchPage, id, L, N, POC, q, world } from './world.mjs'
import { MANUAL, PATHS, EQUIVALENT } from './mutants_pages.mjs'
const DIR = resolve(POC, 'server/app/orders'), OUT = resolve(POC, 'c8/results'), PORT = process.env.ABAAD_NODE_PORT ?? 3333, gp = gaps()
const want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', [part, parts] = (process.argv.find((a) => a.startsWith('--shard='))?.slice(8) ?? '1/1').split('/').map(Number)
const code = (f) => readFileSync(resolve(DIR, f), 'utf8')
/** [الملفّ، الموضع، الطول، البديل، وصف] */
function automatic(file) {
  const s = code(file), out = [], add = (re, to) => { for (const m of s.matchAll(re)) out.push([file, m.index, m[0].length, typeof to === 'function' ? to(m[0]) : to]) }
  add(/\band\b(?=[^`\n]*[\w)])/g, 'or'); add(/(?<=\w )desc\b/g, 'asc'); add(/ 0\.0005/g, ' 5000'); add(/\blimit 50\b/g, 'limit 5')
  return out
}
const FILES = Object.keys(PATHS)
/** ما فيه أفعالٌ لا صفحات: شروطُه في ‎mutate_http.mjs --auto‎ */
const ACTIONS = ['preparation.ts', 'support/portal.ts']
const all = [...FILES.filter((f) => !ACTIONS.includes(f)).flatMap(automatic), ...MANUAL.map(([file, from, to]) => { const s = code(file), at = s.indexOf(from); if (at < 0 || s.indexOf(from, at + 1) >= 0) throw new Error(`ليس في موضعٍ واحد: ${file} «${from}»`); return [file, at, from.length, to] })]
const line = (f, at) => code(f).slice(0, at).split('\n').length, around = (f, at) => code(f).slice(Math.max(0, at - 45), at + 45).replace(/\s+/g, ' ')
const list = all.filter((m) => m[0].includes(want)).filter((_, i) => i % parts === part - 1)
const mine = () => execSync('pgrep -f "ace serve|bin/server.ts" || true', { encoding: 'utf8' }).split('\n').filter(Boolean).filter((p) => { try { return readlinkSync(`/proc/${p}/cwd`).startsWith(POC) } catch { return false } })
async function restart() {
  for (const p of mine()) try { process.kill(Number(p), 'SIGKILL') } catch { /* انتهى */ }
  while (mine().length) await new Promise((r) => setTimeout(r, 50))
  const log = openSync(resolve(POC, 'results/adonis-serve.log'), 'w')
  spawn('node', ['ace', 'serve'], { cwd: resolve(POC, 'server'), detached: true, stdio: ['ignore', log, log], env: { ...process.env, PORT: String(PORT), T4_SESSION_OWNER: 'laravel', T5_PHP_UPLOAD_MAX_FILESIZE: '2M', T5_PHP_POST_MAX_SIZE: '8M' } }).unref()
  for (let i = 0; i < 200; i++) { if ((await fetch(`http://127.0.0.1:${PORT}/admin/coupons`, { method: 'POST' }).catch(() => null))?.status === 419) return true; await new Promise((r) => setTimeout(r, 100)) }
  return false
}
/** ما يتبدّل بمرور الدقائق في اللوحة */
const settle = (a, b) => { if (a.page?.props?.fetchedAt && b.page?.props?.fetchedAt) { b.page.props.fetchedAt = a.page.props.fetchedAt; for (const p of [a, b]) for (const o of p.page.props.orders) if (o.scheduled) o.scheduled.minutes_left = 0 } }
const survived = [], original = {}, t0 = Date.now()
mkdirSync(OUT, { recursive: true })
const actors = [...new Set(Object.values(PATHS).flatMap((f) => f({}).map(([w]) => w)))]
await world(actors, async () => {
  const cache = new Map(), wanted = async (who, path, sql = '') => { const k = who + ' ' + path + sql; if (!cache.has(k)) cache.set(k, await fetchPage(L, await actor(who), path, { xhr: true })); return cache.get(k) }
  const extra = await PATHS.prepare?.(q)
  // الصفحةُ قد تكتب (تنتهي روابطُ فات موعدُها)، فطفرةٌ في كتابتها تُفسد ما يُحكم به بعدها: تُعاد القاعدةُ قبل كلّ صفحةٍ وبعد كلّ طفرة. ولا يُسقِط فرقٌ إلّا إن بقي أمام جوابٍ جديدٍ من Laravel
  const differs = async (who, p, sql = '') => { // ‎sql‎: ضبطٌ قبل القراءة
    for (const again of [false, true]) {
      if (again) { cache.delete(who + ' ' + p + sql) }
      const set = async () => { await state.restoreBaseline(); if (sql) await q(sql) }; if (!cache.has(who + ' ' + p + sql)) await set()
      const a = await wanted(who, p, sql); await set(); const b = await fetchPage(N, await actor(who), p, { xhr: true }); settle(a, b)
      if (!compareResponses(a, b, gp).diffs.length) return false
    }
    return true
  }
  // الشاهد: بلا طفرةٍ لا يفترق شيء، قبل البدء وبعد الانتهاء
  const files = [...new Set(list.map((m) => m[0]))], clean = async (when) => { const bad = []; for (const f of files) for (const [who, p, sql] of PATHS[f]({ ...id, ...extra })) if (await differs(who, p, sql)) bad.push(`${who} ${p}`); if (bad.length) throw new Error(`الشاهدُ ${when}: صفحاتٌ تفترق بلا طفرة: ${[...new Set(bad)].slice(0, 5)}`); console.log(`الشاهدُ ${when}: 0 فرق`) }
  await clean('قبل')
  try {
    for (const [file, at, len, to] of list) {
      const path = resolve(DIR, file); original[path] ??= readFileSync(path, 'utf8')
      const beside = around(file, at), label = `${file}:${line(file, at)} «…${beside}…» ⇒ ${to}`
      writeFileSync(path, original[path].slice(0, at) + to + original[path].slice(at + len))
      let dead = !(await restart()) && 'لم يُقلع'
      for (const [who, p, sql] of PATHS[file]({ ...id, ...extra })) if (!dead && await differs(who, p, sql)) dead = `${who} ${p}`
      const why = !dead && EQUIVALENT.find(([f, near]) => f === file && beside.includes(near))?.[2]
      console.log(`${dead ? 'قُتلت' : why ? 'مكافئة' : '✗ نجت'}  ${label} ${dead ? '← ' + dead : (why ?? '')} ${Math.round((Date.now() - t0) / 1000)}s`)
      if (!dead) survived.push({ label, why: why || null })
      writeFileSync(path, original[path]); await state.restoreBaseline()
    }
    await restart(); await clean('بعد')
  } finally { for (const [p, c] of Object.entries(original)) writeFileSync(p, c); await restart() }
})
const open = survived.filter((s) => !s.why)
writeFileSync(resolve(OUT, `mutants-pages-${part}.json`), JSON.stringify({ total: list.length, survived }, null, 1))
console.log(`${open.length ? 'FAIL' : 'PASS'}  [c8] طفرات القراءة — ${list.length}: قُتلت ${list.length - survived.length}، مكافئة ${survived.length - open.length}، ناجية ${open.length}`)
process.exit(open.length ? 1 : 0)
