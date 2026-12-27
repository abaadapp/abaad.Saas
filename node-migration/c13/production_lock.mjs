// C13 — قفلُ قاعدة الإنتاج في خادم الشاشات (t4/env.ts): ما يفتحه وما لا يفتحه. لا قاعدةَ تُتَّصل بها: القفلُ قبل الاتّصال.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { tmpdir } from 'node:os'
const root = resolve(import.meta.dirname, '..'), d = mkdtempSync(tmpdir() + '/lock-'), base = readFileSync(root + '/laravel-ref/.env', 'utf8').replace(/^(DB_DATABASE|APP_ENV)=.*\n?/gm, '')
let bad = 0, n = 0
const start = (db, app, more = {}) => { const f = `${d}/${n}.env`; writeFileSync(f, `${base}\nDB_DATABASE=${db}\n${app === null ? '' : `APP_ENV=${app}\n`}`); const env = { ...process.env, ABAAD_LARAVEL_ENV: f, ABAAD_DATA_DIR: root, ...more }; for (const k of Object.keys(env)) if (env[k] === null) delete env[k]
  const r = spawnSync('node', ['--no-warnings', '--import', './node_modules/@poppinss/ts-exec/build/index.js', '-e', "import('./app/t4/env.ts').then((m) => { console.log('OPEN ' + m.db.options.database); process.exit(0) }, (e) => { console.log('SHUT ' + e.message); process.exit(1) })"], { cwd: root + '/server', env, encoding: 'utf8' }); return (r.stdout + r.stderr).trim() }
const ok = (what, got, want) => { n++; const y = want.test(got); if (!y) bad++; console.log(`${y ? 'PASS' : 'FAIL'}  ${what}${y ? '' : ' — ' + got.slice(0, 300)}`) }
const NAME = { ABAAD_NODE_WEB_DATABASE: 'abaad' }
ok('قاعدةُ الإنتاج بلا إذن', start('abaad', 'production'), /^SHUT refusing/)
ok('بالإذن وAPP_ENV غيرُ production', start('abaad', 'staging', NAME), /^SHUT refusing/)
ok('بالإذن وAPP_ENV غائب', start('abaad', null, NAME), /^SHUT refusing/)
ok('بالإذن «1» لا باسمها', start('abaad', 'production', { ABAAD_NODE_WEB_DATABASE: '1' }), /^SHUT refusing/)
ok('بقفل الخلفيّة وحده', start('abaad', 'production', { ABAAD_NODE_PRODUCTION: 'abaad' }), /^SHUT refusing/)
ok('بحروفٍ كبيرة', start('ABAAD', 'production'), /^SHUT refusing/)
ok('إذنٌ لقاعدةٍ والإعدادُ لغيرها', start('abaad_copy', 'production', NAME), /^SHUT refusing/)
ok('بالإذن كاملًا', start('abaad', 'production', NAME), /^OPEN abaad$/)
ok('قاعدةُ اختبارٍ كما كانت', start('abaad_node_test', 'staging'), /^OPEN abaad_node_test$/)
console.log(`${bad ? 'FAIL' : 'PASS'}  [c13] قفلُ قاعدة الإنتاج — ${n} فحصًا، ${bad} فشل`); process.exit(bad ? 1 : 0)
