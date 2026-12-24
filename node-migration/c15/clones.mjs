// C15 — نسخةٌ من قاعدة الفتحة لكلّ عمليّة اختبارٍ متوازية: لا تتعارك على قفلٍ ولا ينتظر بعضُها بعضًا. الأصلُ للأولى، والنسخُ تُمحى بعد الانتهاء.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const pg = createRequire(import.meta.dirname + '/../server/package.json')('pg'), SRC = process.env.ABAAD_POC_DB
if (!SRC || SRC === 'abaad') throw new Error('clones: ABAAD_POC_DB')
const admin = async (f) => { const c = new pg.Client({ host: '127.0.0.1', port: Number(process.env.PGPORT ?? 54329), user: 'abaad_poc', password: readFileSync(import.meta.dirname + '/../secrets/pg-password.txt', 'utf8').trim(), database: 'postgres' }); await c.connect(); try { return await f(c) } finally { await c.end() } }
export async function clones(n) {
  const names = Array.from({ length: n }, (_, i) => (i ? `${SRC}_p${i}` : SRC)), drop = () => admin(async (c) => { for (const d of names.slice(1)) await c.query(`drop database if exists "${d}" with (force)`) })
  // خادمٌ متّصلٌ بالأصل يمنع النسخ: يُفصل فيعيد الاتّصال وحده
  await drop(); await admin(async (c) => { for (const d of names.slice(1)) { await c.query('select pg_terminate_backend(pid) from pg_stat_activity where datname = $1', [SRC]); await c.query(`create database "${d}" template "${SRC}"`) } })
  return { env: (i) => ({ ...process.env, ABAAD_POC_DB: names[i], DB_DATABASE: names[i], PGDATABASE: names[i] }), drop }
}
