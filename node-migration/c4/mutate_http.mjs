// C4 — طفراتُ المتحكّمات والباب: كلُّ حارسٍ وكتابةٍ يُنزع في نسخة الخادم الجارية ثمّ تُشغَّل سيناريوهاتُه؛ ما لم يختلف شيءٌ فقد نجا.
//   node c4/mutate_http.mjs [جزء من الاسم]      يعيد تشغيل خادم Node لكلّ طفرة ويعيد الملفّ كما كان دائمًا
import { execSync, spawn } from 'node:child_process'
import { readFileSync, readlinkSync, openSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { OUT, POC } from './lib.mjs'
import { run } from './runner.mjs'
import { id, world } from './world.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
const DIR = resolve(POC, 'server/app/settings'), PORT = process.env.ABAAD_NODE_PORT ?? 3333, want = process.argv[2] ?? ''
/** [الملفّ، ما يُبدَّل (مرّةً واحدة فيه)، البديل، بادئاتُ السيناريوهات] */
const { default: MUTANTS } = await import('./mutants.mjs')
// طفراتُ بريد الاستعادة تلزمها خوادمُ بالبريد: bash c4/mail.sh --mutants
const list = MUTANTS.filter((m) => m.join(' ').includes(want) && (m[0] === 'recovery_email.ts') === (process.env.C4_MAIL === '1'))
const mine = () => execSync('pgrep -f "ace serve|bin/server.ts" || true', { encoding: 'utf8' }).split('\n').filter(Boolean).filter((p) => { try { return readlinkSync(`/proc/${p}/cwd`).startsWith(POC) } catch { return false } })
const up = async () => { const r = await fetch(`http://127.0.0.1:${PORT}/admin/job-titles`, { method: 'POST' }).catch(() => null); return r?.status === 419 }
async function restart() {
  // SIGKILL: الإغلاقُ الهادئ ينتظر اتّصالات المختبِر المفتوحة
  for (const p of mine()) try { process.kill(Number(p), 'SIGKILL') } catch { /* انتهى */ }
  while (mine().length) await new Promise((r) => setTimeout(r, 50))
  const log = openSync(resolve(POC, 'results/adonis-serve.log'), 'w')
  spawn('node', ['ace', 'serve'], { cwd: resolve(POC, 'server'), detached: true, stdio: ['ignore', log, log], env: { ...process.env, PORT: String(PORT), T4_SESSION_OWNER: 'laravel', T5_PHP_UPLOAD_MAX_FILESIZE: process.env.T5_PHP_UPLOAD_MAX_FILESIZE ?? '2M', T5_PHP_POST_MAX_SIZE: process.env.T5_PHP_POST_MAX_SIZE ?? '8M' } }).unref()
  for (let i = 0; i < 200; i++) { if (await up()) return true; await new Promise((r) => setTimeout(r, 100)) }
  return false
}
// المسافاتُ لا تُطابَق حرفًا: المنسِّقُ يكسر الأسطر كما يشاء
const spot = (from) => new RegExp(from.trim().split(/\s+/).map((t) => t.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')).join('\\s+').replaceAll('\\(', '\\(\\s*').replaceAll('\\)', '\\s*,?\\s*\\)'), 'g')
const off = list.map(([file, from]) => [file, from, (readFileSync(resolve(DIR, file), 'utf8').match(spot(from)) ?? []).length]).filter((x) => x[2] !== 1)
if (off.length) { for (const o of off) console.log(`لا تطابق موضعًا واحدًا (${o[2]}): ${o[0]} «${o[1]}»`); process.exit(2) }
const survived = [], original = {}, t0 = Date.now()
await world(actorsOf(scenarios({})), async () => {
  const all = scenarios(id)
  try {
    for (const [file, from, to, names] of list) {
      const path = resolve(DIR, file); original[path] ??= readFileSync(path, 'utf8')
      writeFileSync(path, original[path].replace(spot(from), () => to))
      let dead = !(await restart()) && 'لم يُقلع'
      const chosen = all.filter((d) => names.split(',').some((n) => d.name.startsWith(n)))
      if (!chosen.length) throw new Error('لا سيناريو باسم ' + names)
      for (const d of chosen) if (!dead) { const r = await run(d); if (!r.ok) dead = d.name }
      console.log(`${dead ? 'قُتلت' : '✗ نجت'}  ${file} «${from.trim().slice(0, 70)}»⇒«${to.trim().slice(0, 40)}» ${dead ? '← ' + dead : `(${names})`} ${Math.round((Date.now() - t0) / 1000)}s`)
      if (!dead) survived.push([file, from, to])
      writeFileSync(path, original[path])
    }
  } finally { for (const [p, c] of Object.entries(original)) writeFileSync(p, c); await restart() }
})
writeFileSync(resolve(OUT, 'mutants-http.json'), JSON.stringify({ total: list.length, survived }, null, 1))
console.log(`${survived.length ? 'FAIL' : 'PASS'}  [c4] طفرات المسارات — ${list.length}: قُتلت ${list.length - survived.length}، ناجية ${survived.length}`)
process.exit(survived.length ? 1 : 0)
