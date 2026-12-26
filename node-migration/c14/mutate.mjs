// C14 — طفراتُ المتحكّمات والباب: كلُّ حارسٍ وكتابةٍ يُنزع في نسخة الخادم الجارية ثمّ تُشغَّل سيناريوهاتُه؛ ما لم يختلف شيءٌ فقد نجا.
//   node c14/mutate_http.mjs [جزء من الاسم]      يعيد تشغيل خادم Node لكلّ طفرة ويعيد الملفّ كما كان دائمًا
import { execSync, spawn } from 'node:child_process'
import { readFileSync, readlinkSync, openSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { OUT, POC } from './lib.mjs'
import { restoreDisk } from './disk.mjs'
import { run } from './runner.mjs'
import { id, world } from './world.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
const DIR = resolve(POC, 'server/app/products'), PORT = process.env.ABAAD_NODE_PORT ?? 3333, want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? ''
/** [الملفّ، ما يُبدَّل (مرّةً واحدة فيه)، البديل، بادئاتُ السيناريوهات] */
const { default: MUTANTS } = await import('./mutants.mjs')
const list = MUTANTS.filter((m) => m.join(' ').includes(want))
// كلُّ طفرةٍ تطابق موضعًا واحدًا — يُفحص قبل أيّ تشغيل
const loose = list.filter(([f, from]) => readFileSync(resolve(DIR, f), 'utf8').split(from).length !== 2)
if (loose.length) { for (const [f, from] of loose) console.log('لا تطابق موضعًا واحدًا:', f, JSON.stringify(from).slice(0, 110)); process.exit(1) }
if (process.argv.includes('--check')) { console.log(list.length + ' طفرة، كلُّها تطابق'); process.exit(0) }
const mine = () => execSync('pgrep -f "ace serve|bin/server.ts" || true', { encoding: 'utf8' }).split('\n').filter(Boolean).filter((p) => { try { return readlinkSync(`/proc/${p}/cwd`).startsWith(POC) } catch { return false } })
const up = async () => { const r = await fetch(`http://127.0.0.1:${PORT}/admin/products/bulk`, { method: 'POST' }).catch(() => null); return r?.status === 419 }
async function restart() {
  // SIGKILL: الإغلاقُ الهادئ ينتظر اتّصالات المختبِر المفتوحة
  for (const p of mine()) try { process.kill(Number(p), 'SIGKILL') } catch { /* انتهى */ }
  while (mine().length) await new Promise((r) => setTimeout(r, 50))
  const log = openSync(resolve(POC, 'results/adonis-serve.log'), 'w')
  spawn('node', ['ace', 'serve'], { cwd: resolve(POC, 'server'), detached: true, stdio: ['ignore', log, log], env: { ...process.env, PORT: String(PORT), T4_SESSION_OWNER: 'laravel', T5_PHP_UPLOAD_MAX_FILESIZE: process.env.T5_PHP_UPLOAD_MAX_FILESIZE ?? '2M', T5_PHP_POST_MAX_SIZE: process.env.T5_PHP_POST_MAX_SIZE ?? '8M' } }).unref()
  for (let i = 0; i < 200; i++) { if (await up()) return true; await new Promise((r) => setTimeout(r, 100)) }
  return false
}
const accepted = [], survived = [], original = {}, t0 = Date.now()
await world(actorsOf(scenarios({})), async () => {
  const all = scenarios(id)
  try {
    for (const [file, from, to, names, equivalent] of list) {
      const path = resolve(DIR, file); original[path] ??= readFileSync(path, 'utf8')
      if (original[path].split(from).length !== 2) throw new Error(`الطفرة لا تطابق موضعًا واحدًا (${original[path].split(from).length - 1}): ${file} «${from}»`)
      writeFileSync(path, original[path].replace(from, () => to))
      let dead = !(await restart()) && 'لم يُقلع'
      const chosen = all.filter((d) => names.split(',').some((n) => d.name.startsWith(n)))
      if (!chosen.length) throw new Error('لا سيناريو باسم ' + names)
      for (const d of chosen) if (!dead) { const r = await run(d); if (!r.ok) dead = d.name }
      console.log(`${dead ? 'قُتلت' : '✗ نجت'}  ${file} «${from.trim().slice(0, 70)}»⇒«${to.trim().slice(0, 40)}» ${dead ? '← ' + dead : `(${names})`} ${Math.round((Date.now() - t0) / 1000)}s`)
      if (!dead) (equivalent ? accepted : survived).push([file, from, to, equivalent])
      if (!dead && equivalent) console.log('     مكافئة: ' + equivalent)
      writeFileSync(path, original[path])
    }
  } finally { for (const [p, c] of Object.entries(original)) writeFileSync(p, c); restoreDisk(); await restart() }
})
writeFileSync(resolve(OUT, 'mutants-http.json'), JSON.stringify({ total: list.length, survived, accepted }, null, 1))
console.log(`${survived.length ? 'FAIL' : 'PASS'}  [c14] طفرات المسارات — ${list.length}: قُتلت ${list.length - survived.length - accepted.length}، ناجية ${survived.length}، مكافئة ${accepted.length}`)
process.exit(survived.length ? 1 : 0)
