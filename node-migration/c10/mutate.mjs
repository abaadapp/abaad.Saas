// C10 — الطفرات: يُفسد سطرًا واحدًا في نسخة الاختبار، يعيد تشغيل Node، ويشغّل ما يجب أن يلتقطه. ‎node c10/mutate.mjs [--only=re] [--shard=1/4]‎
// الجدولُ في c10/mutants.json: ‎{ id, file, from, to, by: [أداة، نمط], equivalent? }‎
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import '../slot.mjs'
const POC = resolve(import.meta.dirname, '..'), PORT = process.env.ABAAD_NODE_PORT ?? 3333
const list = JSON.parse(readFileSync(resolve(import.meta.dirname, 'mutants.json'), 'utf8')), only = process.argv.find((a) => a.startsWith('--only='))?.slice(7)
const env = { ...process.env, MAIL_MAILER: 'smtp', MAIL_HOST: '127.0.0.1', MAIL_PORT: process.env.MAIL_PORT ?? String(PORT - 734), MAIL_USERNAME: '', MAIL_PASSWORD: '', PGOPTIONS: '-c enable_indexscan=off' }
let node = null
const up = async () => { for (let i = 0; i < 240; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/health`)).status === 200) return true } catch {} await new Promise((r) => setTimeout(r, 100)) } return false }
const stop = async () => { if (!node) return; const gone = new Promise((r) => node.once('exit', r)); process.kill(-node.pid, 'SIGTERM'); await Promise.race([gone, new Promise((r) => setTimeout(r, 4000))]); node = null; await new Promise((r) => setTimeout(r, 300)) }
const start = async () => { node = spawn('node', ['ace', 'serve'], { cwd: resolve(POC, 'server'), env: { ...env, PORT }, stdio: 'ignore', detached: true }); return up() }
execFileSync('bash', ['-c', `for p in $(pgrep -f "ace serve|bin/server.ts"); do case "$(readlink /proc/$p/cwd)" in "${POC}"/*) kill $p;; esac; done; sleep 1; true`])
const rows = []; let survived = 0
const check = ([tool, pattern]) => spawnSync('node', [resolve(import.meta.dirname, `${tool}.mjs`), ...(pattern ? [`--only=${pattern}`] : [])], { env, encoding: 'utf8', timeout: 240000 })
// السيناريو يمرّ على الشيفرة السليمة أوّلًا: ساقطٌ بلا طفرةٍ يعدّ كلَّ طفرةٍ مقتولة
const [part, parts] = (process.argv.find((a) => a.startsWith('--shard='))?.slice(8) ?? '1/1').split('/').map(Number), tools = [...new Set(list.map((m) => JSON.stringify(m.by)))].sort()
const chosen = list.filter((x) => (!only || new RegExp(only).test(x.id)) && tools.indexOf(JSON.stringify(x.by)) % parts === part - 1), sound = new Map()
await start()
for (const by of new Map(chosen.map((m) => [JSON.stringify(m.by), m.by])).values()) { const r = check(by); sound.set(JSON.stringify(by), r.status === 0 && !/: 0\/0/.test(r.stdout)); if (!sound.get(JSON.stringify(by))) console.log(`UNSOUND ${by.join(' ')} — ${(r.stdout + r.stderr).slice(-200)}`) }
await stop()
for (const m of chosen) {
  const file = resolve(POC, 'server/app/shell', m.file), src = readFileSync(file, 'utf8')
  if (src.split(m.from).length !== 2) { console.log(`INVALID ${m.id}: «${m.from.slice(0, 60)}» ${src.split(m.from).length - 1} مرّة`); survived++; continue }
  if (!sound.get(JSON.stringify(m.by))) { console.log(`UNSOUND ${m.id}`); survived++; continue }
  writeFileSync(file, src.replace(m.from, () => m.to))
  let killed = false, why = ''
  try {
    if (m.by[0] !== 'vectors' && !(await start())) { killed = true; why = 'لا يُقلع' }
    else { const r = check(m.by); killed = r.status !== 0; why = (r.stdout.split('\n').find((l) => /^FAIL|✗/.test(l)) ?? '').slice(0, 90) }
  } finally { writeFileSync(file, src); await stop() }
  const word = killed ? 'KILLED' : m.equivalent ? 'EQUIVALENT' : 'SURVIVED'; if (word === 'SURVIVED') survived++
  rows.push([m.id, word]); console.log(`${word} ${m.id} — ${killed ? why : (m.equivalent ?? '')}`)
}
console.log(`C10-MUTANTS: killed=${rows.filter((r) => r[1] === 'KILLED').length} equivalent=${rows.filter((r) => r[1] === 'EQUIVALENT').length} survived=${survived} of ${chosen.length}`)
process.exit(survived ? 1 : 0)
