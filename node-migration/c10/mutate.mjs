// C10 — الطفرات: يُفسد سطرًا واحدًا في نسخة الاختبار، يعيد تشغيل Node، ويشغّل ما يجب أن يلتقطه. ‎node c10/mutate.mjs [--only=re] [--shard=1/4]‎
// الجدولُ في c10/mutants.json: ‎{ id, file, from, to, by: [أداة، نمط], equivalent? }‎
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import '../slot.mjs'
const POC = resolve(import.meta.dirname, '..'), PORT = process.env.ABAAD_NODE_PORT ?? 3333
const list = JSON.parse(readFileSync(resolve(import.meta.dirname, 'mutants.json'), 'utf8')), only = process.argv.find((a) => a.startsWith('--only='))?.slice(7)
const ini = (k) => execFileSync('php', ['-r', `echo ini_get("${k}");`], { encoding: 'utf8' })
// بيئةُ Node كما يضعها c10/servers.sh حرفًا؛ والأدواتُ ببيئتها هي كما في c10/run.sh
const env = { ...process.env, T4_SESSION_OWNER: 'laravel', T5_PHP_UPLOAD_MAX_FILESIZE: ini('upload_max_filesize'), T5_PHP_POST_MAX_SIZE: ini('post_max_size'), QUEUE_CONNECTION: 'database', C10_NODE_ENDS_SESSIONS: '1', POS_TILL_HEALTH_BELL: 'true', MAIL_MAILER: 'smtp', MAIL_HOST: '127.0.0.1', MAIL_PORT: process.env.MAIL_PORT ?? String(PORT - 734), MAIL_USERNAME: '', MAIL_PASSWORD: '' }
let node = null
const up = async () => { for (let i = 0; i < 240; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/health`)).status === 200) return true } catch {} await new Promise((r) => setTimeout(r, 100)) } return false }
const stop = async () => { if (!node) return; const gone = new Promise((r) => node.once('exit', r)); process.kill(-node.pid, 'SIGTERM'); await Promise.race([gone, new Promise((r) => setTimeout(r, 4000))]); node = null; await new Promise((r) => setTimeout(r, 300)) }
const start = async () => { node = spawn('node', ['ace', 'serve'], { cwd: resolve(POC, 'server'), env: { ...env, PORT }, stdio: 'ignore', detached: true }); return up() }
execFileSync('bash', ['-c', `for p in $(pgrep -f "ace serve|bin/server.ts"); do case "$(readlink /proc/$p/cwd)" in "${POC}"/*) kill $p;; esac; done; sleep 1; true`])
const rows = []; let survived = 0
// أداةُ سيناريوهاتٍ تعمل مرّةً لكلّ طفراتها (world.mjs --serve)؛ وما لا سيناريو فيه (vectors, guards) عمليّةٌ لكلّ حكم
let tool = null
const quit = async () => { if (!tool) return; const gone = new Promise((r) => tool.p.once('exit', r)); tool.p.stdin.end(); await gone; tool = null }
const until = (t, mark) => new Promise((done) => { const end = setTimeout(() => done({ status: 1, stdout: t.out + ' انتهت المهلة' }), 400000), look = () => { const m = mark.exec(t.out); if (m || t.p.exitCode !== null) { clearTimeout(end); t.look = null; done({ status: m?.[0] === '@@bad\n' || !m ? 1 : 0, stdout: t.out }) } }; t.look = look; look() })
async function check([name, pattern]) {
  if (!pattern) { await quit() /* منفذُ البريد واحد */; const r = spawnSync('node', [resolve(import.meta.dirname, `${name}.mjs`)], { encoding: 'utf8', timeout: 240000 }); return { status: r.status, stdout: r.stdout + r.stderr } }
  if (tool?.name !== name) {
    await quit(); tool = { name, out: '', p: spawn('node', [resolve(import.meta.dirname, `${name}.mjs`), '--serve'], { stdio: ['pipe', 'pipe', 'pipe'] }) }; const t = tool
    for (const s of [t.p.stdout, t.p.stderr]) s.on('data', (d) => { t.out += d; t.look?.() }); t.p.on('exit', () => t.look?.())
    if ((await until(t, /@@ready\n/)).status) { const log = resolve(POC, `results/mutate-${name}-${Date.now()}.log`); writeFileSync(log, t.out); throw new Error(`${name}: البذرُ سقط — ${log}`) }
  }
  tool.out = ''; tool.p.stdin.write(pattern + '\n'); return until(tool, /@@(ok|bad)\n/)
}
// السيناريو يمرّ على الشيفرة السليمة أوّلًا: ساقطٌ بلا طفرةٍ يعدّ كلَّ طفرةٍ مقتولة
const [part, parts] = (process.argv.find((a) => a.startsWith('--shard='))?.slice(8) ?? '1/1').split('/').map(Number), tools = [...new Set(list.map((m) => JSON.stringify(m.by)))].sort()
const chosen = list.filter((x) => (!only || new RegExp(only).test(x.id)) && tools.indexOf(JSON.stringify(x.by)) % parts === part - 1).sort((a, b) => (a.by[0] < b.by[0] ? -1 : a.by[0] > b.by[0] ? 1 : 0)), sound = new Map()
await start()
for (const by of new Map(chosen.map((m) => [JSON.stringify(m.by), m.by])).values()) { const r = await check(by); sound.set(JSON.stringify(by), r.status === 0 && !/: 0\/0/.test(r.stdout)); if (!sound.get(JSON.stringify(by))) console.log(`UNSOUND ${by.join(' ')} — ${r.stdout.slice(-300)}`) }
await stop()
for (const m of chosen) {
  const file = resolve(POC, 'server/app/shell', m.file), src = readFileSync(file, 'utf8')
  if (src.split(m.from).length !== 2) { console.log(`INVALID ${m.id}: «${m.from.slice(0, 60)}» ${src.split(m.from).length - 1} مرّة`); survived++; continue }
  if (!sound.get(JSON.stringify(m.by))) { console.log(`UNSOUND ${m.id}`); survived++; continue }
  writeFileSync(file, src.replace(m.from, () => m.to))
  let killed = false, why = ''
  try {
    if (m.by[0] !== 'vectors' && !(await start())) { killed = true; why = 'لا يُقلع' }
    else { const r = await check(m.by); killed = r.status !== 0; why = (r.stdout.split('\n').find((l) => /^FAIL|✗/.test(l)) ?? '').slice(0, 90) }
  } finally { writeFileSync(file, src); await stop() }
  const word = killed ? 'KILLED' : m.equivalent ? 'EQUIVALENT' : 'SURVIVED'; if (word === 'SURVIVED') survived++
  rows.push([m.id, word]); console.log(`${word} ${m.id} — ${killed ? why : (m.equivalent ?? '')}`)
}
await quit()
console.log(`C10-MUTANTS: killed=${rows.filter((r) => r[1] === 'KILLED').length} equivalent=${rows.filter((r) => r[1] === 'EQUIVALENT').length} survived=${survived} of ${chosen.length}`)
process.exit(survived ? 1 : 0)
