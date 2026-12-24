// C6 — إعادةُ تشغيل خادم Node في هذه النسخة وحدها (للطفرات)
import { execSync, spawn } from 'node:child_process'
import { openSync, readFileSync, readlinkSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC } from './lib.mjs'
import { N } from './world.mjs'
const { port: PORT } = new URL(N) // منفذُ المشغّل نفسُه، ولو لم يُصدَّر env.sh
const mine = () => execSync('pgrep -f "ace serve|bin/server.ts" || true', { encoding: 'utf8' }).split('\n').filter(Boolean).filter((p) => { try { return readlinkSync(`/proc/${p}/cwd`).startsWith(POC + '/') } catch { return false } })
const up = async () => (await fetch(`http://127.0.0.1:${PORT}/admin/projects`, { method: 'POST' }).catch(() => null))?.status === 419
export async function restart() {
  for (const p of mine()) try { process.kill(Number(p), 'SIGKILL') } catch { /* انتهى */ }
  while (mine().length) await new Promise((r) => setTimeout(r, 50))
  const log = openSync(resolve(POC, 'results/adonis-serve.log'), 'w')
  // بيئةُ c6/servers.sh نفسُها: خادمٌ يُعاد بغيرها يخالف Laravel بلا طفرة، فيُحسب كلُّ قتلٍ كاذبًا
  const paymob = `http://127.0.0.1:${Number(PORT) + 1000}`, ours = { ABAAD_PAYMOB_BASE: paymob, META_GRAPH_URL: `${paymob}/graph`, QUEUE_CONNECTION: 'database', WHATSAPP_INVOICE_TASK_NOTICES_BUSINESSES: '1,5', WHATSAPP_INVOICE_SEND_ENABLED: process.env.C6_SEND ?? 'true' }
  const env = { ...process.env, ...ours, PORT: String(PORT), T4_SESSION_OWNER: 'laravel', T5_PHP_UPLOAD_MAX_FILESIZE: process.env.T5_PHP_UPLOAD_MAX_FILESIZE ?? '2M', T5_PHP_POST_MAX_SIZE: process.env.T5_PHP_POST_MAX_SIZE ?? '8M' }
  spawn('node', ['ace', 'serve'], { cwd: resolve(POC, 'server'), detached: true, stdio: ['ignore', log, log], env }).unref()
  for (let i = 0; i < 200; i++) { if (await up()) return true; await new Promise((r) => setTimeout(r, 100)) }
  return false
}
/** طفراتٌ على ملفٍّ أو أكثر في هذه النسخة: `[الملفّ، من، إلى، بادئة]`، و`ask(بادئة)` تُرجع ما كشفها أو false. يعيد الملفّات دائمًا، ويردّ عدد الناجيات */
export async function mutate(list, ask) {
  const kept = {}, alive = [], t0 = Date.now()
  try {
    for (const [name, from, to, scope] of list) {
      const file = resolve(POC, 'server/app/invoices', name), s = (kept[file] ??= readFileSync(file, 'utf8'))
      if (s.split(from).length !== 2) throw new Error(`الطفرة لا تطابق موضعًا واحدًا: ${name} «${from}»`)
      writeFileSync(file, s.replace(from, () => to))
      const dead = (await restart()) ? await ask(scope) : 'لم يُقلع'
      writeFileSync(file, s)
      if (!dead) alive.push(from)
      console.log(`${dead ? 'قُتلت' : '✗ نجت'}  ${name} «${from.slice(0, 80)}»⇒«${to.slice(0, 40)}» ${dead ? '← ' + dead : `(${scope})`} ${Math.round((Date.now() - t0) / 1000)}s`)
    }
  } finally {
    for (const [f, s] of Object.entries(kept)) writeFileSync(f, s)
    await restart()
  }
  console.log(`${alive.length ? 'FAIL' : 'PASS'}  [c6] الطفرات — ${list.length}: قُتلت ${list.length - alive.length}، ناجية ${alive.length}`)
  return alive.length
}
