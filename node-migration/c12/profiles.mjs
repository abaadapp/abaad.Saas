// C12 — ما لا يُفتح إلّا بإعداد الخادم: الحذفُ النهائيّ والبريد. لكلّ إعدادٍ يُكتب في ‎.env‎ المرجع ويُعاد تشغيلُ الخادمين، ثمّ تُشغَّل سيناريوهاتُه عليهما، ثمّ يعود الملفُّ كما كان.
//   node c12/profiles.mjs [--only اسم | --gate]     لا شيءَ يخرج: البريدُ إلى مستقبِلٍ على 127.0.0.1، والقرصُ المستقلّ مجلّدٌ مؤقّت، والمفتاحُ اصطناعيّ
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), FILE = resolve(POC, 'laravel-ref/.env'), KEPT = FILE + '.c12-kept', copies = mkdtempSync(resolve(tmpdir(), 'c12-copies-'))
export const KEY = 'base64:' + Buffer.from('c12-synthetic-purge-archive-key!').toString('base64')
const app = /^APP_KEY=(.*)$/m.exec(readFileSync(FILE, 'utf8'))[1], port = String(Number(process.env.ABAAD_NODE_PORT ?? 3333) - 734)
const ready = { BUSINESS_PURGE_ENABLED: 'true', BUSINESS_PURGE_ASSUME_WORKER: 'true', BUSINESS_PURGE_OFFSITE_DISK: 'purge-copy', BUSINESS_PURGE_LOCAL_ROOT: copies, BUSINESS_PURGE_ALLOW_LOCAL: 'true', BUSINESS_PURGE_ARCHIVE_KEY: KEY, MAIL_MAILER: 'smtp', MAIL_HOST: '127.0.0.1', MAIL_PORT: port, MAIL_USERNAME: '', MAIL_PASSWORD: '', QUEUE_CONNECTION: 'database' }
/** الأوّلُ فيه كلُّ شيءٍ جاهز (والبريدُ يُستقبل أو يُرفض من المستقبِل نفسه)؛ وما بعده بابُ الحذف وحدَه حين ينقص شرط */
const PROFILES = {
  ready, 'بلا عامل': { BUSINESS_PURGE_ASSUME_WORKER: 'false' }, 'العاملُ يُسأل عنه الجهاز': { BUSINESS_PURGE_ASSUME_WORKER: null }, sync: { QUEUE_CONNECTION: 'sync' }, 'بلا قرص': { BUSINESS_PURGE_OFFSITE_DISK: null }, 'قرصٌ مجهول': { BUSINESS_PURGE_OFFSITE_DISK: 'nope' }, 'القرصُ نفسُه': { BUSINESS_PURGE_OFFSITE_DISK: 'local' }, 'قرصٌ يشترك في المجلّد': { BUSINESS_PURGE_LOCAL_ROOT: resolve(POC, 'laravel-ref/storage/app/private/copies') }, 'قرصٌ لا يُكتب فيه': { BUSINESS_PURGE_LOCAL_ROOT: '/proc/c12' },
  'بلا مفتاح': { BUSINESS_PURGE_ARCHIVE_KEY: null }, 'مفتاحٌ قصير': { BUSINESS_PURGE_ARCHIVE_KEY: 'base64:YWJj' }, 'مفتاحُ التطبيق': { BUSINESS_PURGE_ARCHIVE_KEY: app }, 'مفتاحٌ ليس base64': { BUSINESS_PURGE_ARCHIVE_KEY: '@@@' }, 'إنتاجٌ وقرصٌ محلّيّ': { APP_ENV: 'production', BUSINESS_PURGE_ALLOW_LOCAL: 'false' }, 'إنتاجٌ وقرصٌ محلّيٌّ مأذون': { APP_ENV: 'production' }, 'مجلّدٌ فوق الأرشيف': { BUSINESS_PURGE_LOCAL_ROOT: resolve(POC, 'laravel-ref/storage/app') }, 'بلا بادئة': { BUSINESS_PURGE_OFFSITE_PREFIX: '/' },
}
const at = process.argv.indexOf('--only'), only = at > 0 ? process.argv[at + 1] : null, but = process.argv.includes('--gate'), mutants = process.argv.includes('--run'), servers = (a) => spawnSync('bash', [resolve(POC, 'servers.sh'), a], { stdio: 'ignore' }) // --only ready --run --ids … --out …: الطفراتُ تحت هذا الإعداد
if (existsSync(KEPT)) renameSync(KEPT, FILE) // تشغيلٌ سابقٌ قُطع
copyFileSync(FILE, KEPT); let bad = 0
const back = () => { if (existsSync(KEPT)) renameSync(KEPT, FILE); rmSync(copies, { recursive: true, force: true }); servers('stop-keep-db'); servers('start') }
for (const g of ['SIGTERM', 'SIGINT']) process.on(g, () => { back(); process.exit(1) })
try {
  for (const [name, more] of Object.entries(PROFILES).filter(([n]) => (!only || n === only) && (!but || n !== 'ready'))) {
    let text = readFileSync(KEPT, 'utf8'); const want = { ...ready, ...more }
    for (const k of Object.keys(want)) text = text.replace(new RegExp(`^${k}=.*\\n?`, 'gm'), '')
    writeFileSync(FILE, text.trimEnd() + '\n' + Object.entries(want).filter(([, v]) => v !== null).map(([k, v]) => `${k}=${v}\n`).join(''))
    servers('stop-keep-db'); servers('start')
    const r = spawnSync('node', mutants ? ['c12/mutate.mjs', '--config', name === 'ready' ? 'ready' : 'gate', '--run', ...process.argv.slice(process.argv.indexOf('--run') + 1), '--out', resolve(POC, `c12/results/config-${Object.keys(PROFILES).indexOf(name)}.json`)] : ['c12/writes.mjs', '--config', name === 'ready' ? 'ready' : 'gate', ...process.argv.filter((a) => a === '--quiet')], { cwd: POC, encoding: 'utf8', env: { ...process.env, C12_SMTP: port, C12_COPIES: copies, C12_PURGE_KEY: KEY } })
    process.stdout.write(`== ${name}\n${r.stdout}${r.stderr.slice(0, 2000)}`); if (r.status !== 0) bad++
  }
} finally { back() }
console.log(`${bad ? 'FAIL' : 'PASS'}  [c12] إعداداتُ الخادم — ${bad} ساقط`); process.exit(bad ? 1 : 0)
