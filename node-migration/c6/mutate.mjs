// C6 — الطفرات: كلُّ حارسٍ وسطرِ مالٍ يُنزع في نسخة الخادم الجارية ثمّ تُشغَّل سيناريوهاتُه (أو متّجهاتُه)؛ ما لم يختلف شيءٌ فقد نجا.
//   node c6/mutate.mjs [جزء من الاسم]      يعيد تشغيل خادم Node لكلّ طفرة ويعيد الملفّ كما كان دائمًا. جانبُ Laravel يُحسب مرّةً لكلّ سيناريو.
import { execSync, spawn, spawnSync } from 'node:child_process'
import { existsSync, openSync, readFileSync, readlinkSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { OUT, POC } from './lib.mjs'
import MUTANTS from './mutants.mjs'
import { run } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, world } from './world.mjs'
const DIR = resolve(POC, 'server/app/invoices'), PORT = process.env.ABAAD_NODE_PORT ?? 3333, want = process.argv[2] ?? ''
const list = MUTANTS.filter((m) => m.join(' ').includes(want)), original = {}, survived = [], t0 = Date.now()
const mine = () => execSync('pgrep -f "ace serve|bin/server.ts" || true', { encoding: 'utf8' }).split('\n').filter(Boolean).filter((p) => { try { return readlinkSync(`/proc/${p}/cwd`).startsWith(POC + '/') } catch { return false } })
const up = async () => (await fetch(`http://127.0.0.1:${PORT}/admin/projects`, { method: 'POST' }).catch(() => null))?.status === 419
async function restart() {
  for (const p of mine()) try { process.kill(Number(p), 'SIGKILL') } catch { /* انتهى */ }
  while (mine().length) await new Promise((r) => setTimeout(r, 50))
  const log = openSync(resolve(POC, 'results/adonis-serve.log'), 'w')
  const env = { ...process.env, PORT: String(PORT), T4_SESSION_OWNER: 'laravel', T5_PHP_UPLOAD_MAX_FILESIZE: process.env.T5_PHP_UPLOAD_MAX_FILESIZE ?? '2M', T5_PHP_POST_MAX_SIZE: process.env.T5_PHP_POST_MAX_SIZE ?? '8M' }
  spawn('node', ['ace', 'serve'], { cwd: resolve(POC, 'server'), detached: true, stdio: ['ignore', log, log], env }).unref()
  for (let i = 0; i < 200; i++) { if (await up()) return true; await new Promise((r) => setTimeout(r, 100)) }
  return false
}
if (!existsSync(resolve(OUT, 'vectors.out.jsonl'))) spawnSync('node', ['c6/vectors.mjs'], { cwd: POC })
async function killer(all, names) {
  if (names === 'vectors') return spawnSync('node', ['c6/vectors.mjs', '--replay'], { cwd: POC }).status !== 0 && 'المتّجهات'
  if (!(await restart())) return 'لم يُقلع'
  for (const prefix of names.split(',')) {
    const chosen = all.filter((d) => d.name.startsWith(prefix))
    if (!chosen.length) throw new Error('لا سيناريو باسم ' + prefix)
    for (const d of chosen) if (!(await run(d, { cached: true })).ok) return d.name
  }
  return false
}
await world(actorsOf(() => true), async () => {
  const all = scenarios(id)
  try {
    for (const [file, from, to, names] of list) {
      const path = resolve(DIR, file)
      original[path] ??= readFileSync(path, 'utf8')
      const hits = original[path].split(from).length - 1
      if (hits !== 1) throw new Error(`الطفرة لا تطابق موضعًا واحدًا (${hits}): ${file} «${from}»`)
      writeFileSync(path, original[path].replace(from, () => to))
      const dead = await killer(all, names)
      console.log(`${dead ? 'قُتلت' : '✗ نجت'}  ${file} «${from.trim().slice(0, 70)}»⇒«${to.trim().slice(0, 40)}» ${dead ? '← ' + dead : `(${names})`} ${Math.round((Date.now() - t0) / 1000)}s`)
      if (!dead) survived.push([file, from, to])
      writeFileSync(path, original[path])
    }
  } finally {
    for (const [p, c] of Object.entries(original)) writeFileSync(p, c)
    await restart()
  }
})
writeFileSync(resolve(OUT, 'mutants.json'), JSON.stringify({ total: list.length, survived }, null, 1))
console.log(`${survived.length ? 'FAIL' : 'PASS'}  [c6] الطفرات — ${list.length}: قُتلت ${list.length - survived.length}، ناجية ${survived.length}`)
process.exit(survived.length ? 1 : 0)
