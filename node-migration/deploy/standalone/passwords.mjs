// كلمةُ مرورٍ واحدةٌ جديدة لكلّ مستخدمي الاختبار، تُولَّد على الخادم وتُكتب في ملفٍّ لا يقرؤه غيرُ صاحبه. ترفض قاعدةً فيها بريدٌ حقيقيّ.
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const root = resolve(import.meta.dirname, '..'), need = createRequire(root + '/app/package.json'), pg = need('pg'), bcrypt = need('bcryptjs')
const { readFileSync } = await import('node:fs'), env = Object.fromEntries(readFileSync(root + '/data/laravel-ref/.env', 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]))
const db = new pg.Client({ host: env.DB_HOST, port: +env.DB_PORT, user: env.DB_USERNAME, password: env.DB_PASSWORD, database: env.DB_DATABASE }); await db.connect()
const real = (await db.query("select count(*)::int n from users where email !~ '@(poc|c[0-9]+|t[0-9a-z]+|abaad|example)?\\.?test$' and email !~ '\\.test$'")).rows[0].n
if (real) { console.log(`مرفوض: ${real} مستخدمًا ببريدٍ ليس للاختبار`); process.exit(1) }
const word = randomBytes(9).toString('base64url') + '7a', n = (await db.query('update users set password = $1, remember_token = null', [bcrypt.hashSync(word, 12).replace(/^\$2b\$/, '$2y$')])).rowCount
await db.query('delete from sessions'); writeFileSync(root + '/config/test-password.txt', word + '\n', { mode: 0o600 })
const who = (await db.query("select email, role from users where email in ('super@poc.test', 'admin_a@poc.test', 'manager_a@poc.test', 'cashier_a@poc.test') order by id")).rows
console.log(`${n} مستخدمًا. كلمةُ المرور في config/test-password.txt. للدخول: ${who.map((u) => `${u.email} (${u.role})`).join('، ')}`); await db.end()
