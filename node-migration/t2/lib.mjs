// T2 — أدوات مشتركة: دخول عبر Laravel، طلبات إلى أيّ النظامين بالكعكات نفسها، ولقطةٌ لكلّ ما كُتب في القاعدة.
import '../slot.mjs' // حارس الفتحة: ‎.slot‎ (يملأ ABAAD_POC_DB… ويرفض المخالِف)
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; import { resolve } from 'node:path'
export const POC = resolve(import.meta.dirname, '..')
const require = createRequire(resolve(POC, 'server/package.json')); const pg = require('pg')
pg.types.setTypeParser(1700, (v) => v)   // numeric كنصّ: لا تقريب في الطريق
pg.types.setTypeParser(1082, (v) => v)   // date كنصّ
pg.types.setTypeParser(1114, (v) => v)   // timestamp كنصّ
pg.types.setTypeParser(20, (v) => Number(v))
export const L = `http://127.0.0.1:${process.env.ABAAD_LARAVEL_PORT ?? 8000}`; export const N = `http://127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}`
const PW = readFileSync(resolve(POC, 'secrets/test-user-password.txt'), 'utf8').trim()
export const USERS = JSON.parse(readFileSync(resolve(POC, 't4/data/oracle-users.json'), 'utf8'))
export const db = new pg.Pool({ host: '127.0.0.1', port: 54329, database: process.env.ABAAD_POC_DB ?? 'abaad_poc_t4', user: 'abaad_poc', password: readFileSync(resolve(POC, 'secrets/pg-password.txt'), 'utf8').trim(), max: 4 })
export const q = async (s, p = []) => (await db.query(s, p)).rows
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function login(key) {
  const email = key.includes('@') ? key : `${key}@poc.test`; const c = {}
  const ab = (r) => { for (const l of r.headers.getSetCookie()) { const [p] = l.split(';'); const i = p.indexOf('='); c[p.slice(0, i).trim()] = p.slice(i + 1) } }
  const ck = () => Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; ')
  ab(await fetch(L + '/login', { redirect: 'manual' }))
  const r = await fetch(L + '/login', { method: 'POST', redirect: 'manual', headers: { Cookie: ck(), 'X-XSRF-TOKEN': decodeURIComponent(c['XSRF-TOKEN']), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ email, password: PW }) })
  ab(r)
  return { ck, c, ab, email, id: USERS[email]?.id, loginStatus: r.status }
}

/** طلب كتابة كما يرسله Inertia: JSON + XSRF. `base` أحد النظامين. */
export async function send(base, method, path, jar, body, extra = {}) {
  const headers = { Cookie: jar.ck(), Referer: L + '/admin/expenses', 'X-Requested-With': 'XMLHttpRequest', Accept: 'text/html, application/xhtml+xml', 'X-Inertia': 'true', ...extra }
  if (!('X-XSRF-TOKEN' in extra) && jar.c['XSRF-TOKEN']) headers['X-XSRF-TOKEN'] = decodeURIComponent(jar.c['XSRF-TOKEN'])
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const r = await fetch(base + path, { method, redirect: 'manual', headers, body: body === undefined ? undefined : JSON.stringify(body) })
  jar.ab(r)
  let json = null; const text = await r.text(); try { json = JSON.parse(text) } catch {}
  return { status: r.status, location: r.headers.get('location'), json, text }
}

const TABLES = ['expenses', 'transactions', 'journal_entries', 'journal_lines', 'expense_branch_allocations', 'activity_logs']
/** علامةٌ مائيّة: أعلى معرّف في كلّ جدول ماليّ + عدد صفوف كلّ جداول القاعدة */
export async function mark() {
  const ids = {}; for (const t of TABLES) ids[t] = (await q(`select coalesce(max(id),0)::int m from ${t}`))[0].m
  const counts = {}; for (const r of await q(`select relname, n_live_tup from pg_stat_user_tables`)) counts[r.relname] = 0
  for (const t of Object.keys(counts)) counts[t] = (await q(`select count(*)::int c from "${t}"`))[0].c
  return { ids, counts }
}
/** كلّ ما كُتب بعد العلامة — وأسماء الجداول الأخرى التي تغيّر عددُ صفوفها */
export async function since(m) {
  const rows = {}; for (const t of TABLES) rows[t] = await q(`select * from ${t} where id > $1 order by id`, [m.ids[t]])
  const now = await mark(); const others = Object.keys(now.counts).filter((t) => !TABLES.includes(t) && now.counts[t] !== m.counts[t] && t !== 'sessions')
  return { rows, others }
}
