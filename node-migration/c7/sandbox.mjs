// C7 — مجلّدُ عملٍ مؤقّت بقاعدةٍ منسوخة ومنفذين: للطفرات (نسخةُ server تُبدَّل) ولسياسات الرواتب (سجلُّها يُفتح في النسخة وحدها)
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
export const POC = resolve(import.meta.dirname, '..')
export const sql = (s) => execFileSync('psql', ['-d', 'postgres', '-qAtc', s], { stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8' })
/** ينسخ قاعدة المسار إلى كلّ اسم: النسخُ من قالبٍ يلزمه أن لا يتّصل به أحد، فيتوقّف الخادمان لحظةً ثمّ يعودان */
export function cloneDatabase(names) {
  execFileSync('bash', ['servers.sh', 'stop-keep-db'], { cwd: POC, stdio: 'ignore' })
  // عمّالُ php -S قد يتأخّر إغلاقُهم: تُنهى اتّصالاتُ قاعدة هذه الفتحة وحدها
  sql(`select pg_terminate_backend(pid) from pg_stat_activity where datname = '${process.env.ABAAD_POC_DB}' and pid <> pg_backend_pid()`)
  try { for (const n of names) { dropDatabase(n); sql(`create database ${n} template ${process.env.ABAAD_POC_DB}`) } } finally { execFileSync('bash', ['servers.sh', 'start'], { cwd: POC, stdio: 'ignore' }) }
}
export const dropDatabase = (n) => sql(`drop database if exists ${n} with (force)`)
/** @param o.laravel نسخةُ laravel-ref كاملةً لا رابطًا إليها */
export function sandbox(name, { database, laravelPort, nodePort, laravel = false }) {
  const root = resolve(POC, '../..', name), dir = resolve(root, 'node-migration')
  rmSync(root, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
  for (const f of readdirSync(POC)) if (!['pg-data', 'secrets', 'laravel-ref', 'results', 'server', '.slot'].includes(f)) cpSync(resolve(POC, f), resolve(dir, f), { recursive: true })
  cpSync(resolve(POC, 'server'), resolve(dir, 'server'), { recursive: true, filter: (p) => !p.endsWith('/node_modules'), verbatimSymlinks: true })
  for (const l of ['pg-data', 'secrets', 'server/node_modules', ...(laravel ? [] : ['laravel-ref'])]) symlinkSync(resolve(POC, l), resolve(dir, l))
  for (const f of readdirSync(resolve(POC, '..'))) if (f !== 'node-migration' && f !== '.git') symlinkSync(resolve(POC, '..', f), resolve(root, f)) // الواجهةُ روابطُ إلى جذر المستودع
  // إصدارُ الأصول «1» كما في ace serve الذي سُجّلت عليه الأجوبة
  edit(resolve(dir, 'server/config/inertia.ts'), 'defineConfig({', "defineConfig({ assetsVersion: '1',")
  edit(resolve(dir, 'server/.env'), /^PORT=.*$/m, `PORT=${nodePort}`)
  mkdirSync(resolve(dir, 'results/auto'), { recursive: true })
  if (laravel) {
    execFileSync('cp', ['-a', '--reflink=auto', resolve(POC, 'laravel-ref'), resolve(dir, 'laravel-ref')])
    edit(resolve(dir, 'laravel-ref/.env'), /^DB_DATABASE=.*$/m, `DB_DATABASE=${database}`); edit(resolve(dir, 'laravel-ref/.env'), /^APP_URL=.*$/m, `APP_URL=http://127.0.0.1:${laravelPort}`)
  }
  const slot = { ABAAD_POC_DB: database, ABAAD_LARAVEL_PORT: String(laravelPort), ABAAD_NODE_PORT: String(nodePort) }
  writeFileSync(resolve(dir, '.slot'), Object.entries(slot).map(([k, v]) => `${k}=${v}\n`).join(''))
  return { dir, env: { ...process.env, ...slot, POC: dir, PGDATABASE: database, MANIFEST_EVIDENCE_FILE: '' }, remove: () => rmSync(root, { recursive: true, force: true }) }
}
/** يستبدل موضعًا واحدًا، ويتوقّف إن غاب */
export function edit(file, from, to) {
  const s = readFileSync(file, 'utf8'), out = s.replace(from, () => to)
  if (out === s) throw new Error(`${file}: لم يعد فيه ${from}`)
  unlinkSync(file); writeFileSync(file, out)
}
