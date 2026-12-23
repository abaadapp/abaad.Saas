// C6 — إعادةُ تشغيل خادم Node في هذه النسخة وحدها (للطفرات)
import { execSync, spawn } from 'node:child_process'
import { openSync, readlinkSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC } from './lib.mjs'
const PORT = process.env.ABAAD_NODE_PORT ?? 3333
const mine = () => execSync('pgrep -f "ace serve|bin/server.ts" || true', { encoding: 'utf8' }).split('\n').filter(Boolean).filter((p) => { try { return readlinkSync(`/proc/${p}/cwd`).startsWith(POC + '/') } catch { return false } })
const up = async () => (await fetch(`http://127.0.0.1:${PORT}/admin/projects`, { method: 'POST' }).catch(() => null))?.status === 419
export async function restart() {
  for (const p of mine()) try { process.kill(Number(p), 'SIGKILL') } catch { /* انتهى */ }
  while (mine().length) await new Promise((r) => setTimeout(r, 50))
  const log = openSync(resolve(POC, 'results/adonis-serve.log'), 'w')
  const env = { ...process.env, PORT: String(PORT), T4_SESSION_OWNER: 'laravel', T5_PHP_UPLOAD_MAX_FILESIZE: process.env.T5_PHP_UPLOAD_MAX_FILESIZE ?? '2M', T5_PHP_POST_MAX_SIZE: process.env.T5_PHP_POST_MAX_SIZE ?? '8M' }
  spawn('node', ['ace', 'serve'], { cwd: resolve(POC, 'server'), detached: true, stdio: ['ignore', log, log], env }).unref()
  for (let i = 0; i < 200; i++) { if (await up()) return true; await new Promise((r) => setTimeout(r, 100)) }
  return false
}
