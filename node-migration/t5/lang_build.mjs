// T5-lang — بناءٌ نظيف من نسخة نظيفة يخدم واجهتين: عربيّة وإنجليزيّة، بقاموس مبنيّ لا مولَّد يدويًّا.
// 1) نسخة نظيفة (ما يتتبّعه git + غير المُهمَل فقط؛ بلا server/lang ولا server/build ولا t5/data/en.json) بتخطيط المستودع.
// 2) `npm run build` فيها (= scripts/prepare-lang.mjs ثمّ node ace build) ⇒ build/lang/en.json مطابق للمصدر.
// 3) مصدر غائب/مبتور ⇒ فشل البناء برسالة واضحة. 4) بناءٌ بلا القاموس ⇒ يفشل الإقلاع برسالة واضحة (لا 500 متأخّر).
// 5) الخادم المبنيّ على منفذ آخر، بمجلّد بيانات بلا en.json: لكلّ صفحةٍ منقولة عربيّةٌ (locale=ar، translations=null) وإنجليزيّةٌ
//    (locale=en، translations = القاموس كلّه، ومفاتيح مختارة مترجَمة فعلًا لا نصّها العربيّ).
// لا يشغّل app2 ولا يتّصل بخادم؛ يلزم Laravel المرجعيّ (دخول) وقاعدة abaad_mig كبقيّة الحزم.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { login, q, POC } from '../t2/lib.mjs'

const REPO = resolve(POC, '..')
const res = []
const check = (name, ok, detail) => { res.push(ok); console.log(`  ${ok ? '✓' : '✗'} ${name}${ok ? '' : ' ' + JSON.stringify(detail)?.slice(0, 600)}`) }
mkdirSync(join(POC, 'results'), { recursive: true })
const tmp = mkdtempSync(join(POC, 'results', 'langbuild-')) // داخل المجلّد لا /tmp المشترك
let child = null
// يتبع منفذ المسار حتى لا يتصادم مساران (الافتراضيّ 3399 عند 3333)
const PORT = Number(process.env.T5_LANG_PORT ?? 3399 + (Number(process.env.ABAAD_NODE_PORT ?? 3333) - 3333))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

try {
  // ── 1) نسخة نظيفة بتخطيط المستودع ──
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z', '--', 'node-migration/server', 'node-migration/manifest/routes.json', 'lang/en.json'], { cwd: REPO, maxBuffer: 1 << 28 }).toString().split('\0').filter(Boolean)
  for (const f of files) { if (!existsSync(join(REPO, f))) continue; mkdirSync(dirname(join(tmp, f)), { recursive: true }); execFileSync('cp', ['-RL', join(REPO, f), join(tmp, f)]) }
  const S = join(tmp, 'node-migration/server')
  for (const x of ['lang', 'build']) check(`النسخة النظيفة بلا server/${x}`, !existsSync(join(S, x)))
  check('النسخة النظيفة فيها lang/en.json (مصدر Laravel) وscripts/prepare-lang.mjs', existsSync(join(tmp, 'lang/en.json')) && existsSync(join(S, 'scripts/prepare-lang.mjs')))
  // فشل-قبل/نجاح-بعد: T5LANG_OLD=1 يعيد قراءة القاموس من t5/data/en.json (شيفرة ما قبل الإصلاح من HEAD~) في النسخة النظيفة — يجب أن يفشل الفحص
  if (process.env.T5LANG_OLD) for (const f of ['app/t5/lang.ts', 'start/routes.ts']) writeFileSync(join(S, f), execFileSync('git', ['show', `${process.env.T5LANG_OLD}:node-migration/server/${f}`], { cwd: REPO, maxBuffer: 1 << 26 }))
  symlinkSync(join(POC, 'server/node_modules'), join(S, 'node_modules'))
  cpSync(join(POC, 'server/.env'), join(S, '.env'))
  mkdirSync(join(S, 'public'), { recursive: true }); execFileSync('cp', ['-RL', join(POC, 'server/public') + '/.', join(S, 'public') + '/'])

  // ── 3) مصدر غائب أو مبتور ⇒ فشل واضح ──
  const bad = (env) => spawnSync('node', ['scripts/prepare-lang.mjs'], { cwd: S, env: { ...process.env, ...env }, encoding: 'utf8' })
  let r = bad({ ABAAD_LANG_SRC: join(tmp, 'absent.json') })
  check('مصدر الترجمة غائب ⇒ فشل البناء (خروج≠0) برسالة «ملفّ الترجمة غائب»', r.status !== 0 && /ملفّ الترجمة غائب/.test(r.stderr), { s: r.status, e: r.stderr })
  writeFileSync(join(tmp, 'trunc.json'), '{"أ":"a"}')
  r = bad({ ABAAD_LANG_SRC: join(tmp, 'trunc.json') })
  check('مصدر مبتور ⇒ فشل البناء برسالة واضحة', r.status !== 0 && /مبتور|مفتاحًا فقط/.test(r.stderr), { s: r.status, e: r.stderr })
  writeFileSync(join(tmp, 'broken.json'), '{"أ":')
  r = bad({ ABAAD_LANG_SRC: join(tmp, 'broken.json') })
  check('JSON فاسد ⇒ فشل البناء برسالة واضحة', r.status !== 0 && /ليس JSON صالحًا/.test(r.stderr), { s: r.status, e: r.stderr })

  // ── 2) البناء النظيف ──
  const b = spawnSync('npm', ['run', 'build', '--silent'], { cwd: S, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 600000 })
  check('npm run build في النسخة النظيفة ينجح', b.status === 0, { s: b.status, e: (b.stderr || '').slice(-800), o: (b.stdout || '').slice(-400) })
  const src = readFileSync(join(tmp, 'lang/en.json'), 'utf8'), built = existsSync(join(S, 'build/lang/en.json')) ? readFileSync(join(S, 'build/lang/en.json'), 'utf8') : null
  check('build/lang/en.json موجود ومطابق لـlang/en.json بايتًا', built === src, { present: built !== null })
  const dict = JSON.parse(src), keys = Object.keys(dict)

  // ── 4) بلا القاموس ⇒ فشل الإقلاع الواضح (نسخة من البناء بلا lang) ──
  const B = join(S, 'build')
  const dataDir = join(tmp, 'data'); mkdirSync(join(dataDir, 'laravel-ref'), { recursive: true }); mkdirSync(join(dataDir, 'secrets'), { recursive: true })
  for (const d of execFileSync('ls', [POC]).toString().split('\n').filter((x) => /^t\d+[a-z]*$/.test(x))) if (existsSync(join(POC, d, 'data'))) { mkdirSync(join(dataDir, d), { recursive: true }); execFileSync('cp', ['-R', join(POC, d, 'data'), join(dataDir, d, 'data')]) }
  rmSync(join(dataDir, 't5/data/en.json'), { force: true })
  check('مجلّد البيانات المؤقَّت بلا t5/data/en.json (لا اعتماد على الملفّ المولَّد)', !existsSync(join(dataDir, 't5/data/en.json')) && existsSync(join(dataDir, 't5/data/constants.json')))
  cpSync(join(POC, 'laravel-ref/.env'), join(dataDir, 'laravel-ref/.env')); cpSync(join(POC, 'secrets/pg-password.txt'), join(dataDir, 'secrets/pg-password.txt'))
  cpSync(join(S, '.env'), join(B, '.env'))
  const env = { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', NODE_ENV: 'production', ABAAD_DATA_DIR: dataDir, T4_SESSION_OWNER: 'laravel', LOG_LEVEL: 'warn', T5_PHP_UPLOAD_MAX_FILESIZE: '5M', T5_PHP_POST_MAX_SIZE: '48M' } // الحدّان كما في قالب app2
  delete env.ABAAD_LANG_FILE
  const noLang = spawnSync('node', ['bin/server.js'], { cwd: B, env: { ...env, ABAAD_LANG_FILE: join(tmp, 'no-such-en.json') }, encoding: 'utf8', timeout: 60000 })
  check('إقلاع بلا ملفّ الترجمة ⇒ يسقط (≠0) برسالة «ملفّ الترجمة غائب» لا 500 متأخّرًا', noLang.status !== 0 && /ملفّ الترجمة غائب/.test((noLang.stderr || '') + (noLang.stdout || '')), { s: noLang.status, o: ((noLang.stderr || '') + (noLang.stdout || '')).slice(-500) })

  // ── 5) الخادم المبنيّ ──
  child = spawn('node', ['bin/server.js'], { cwd: B, env, stdio: ['ignore', 'pipe', 'pipe'] })
  let log = ''; child.stdout.on('data', (d) => (log += d)); child.stderr.on('data', (d) => (log += d))
  const base = `http://127.0.0.1:${PORT}`
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/login', { redirect: 'manual', signal: AbortSignal.timeout(2000) }); break } catch { await sleep(500) } }
  // HTML أوّل تحميل (كالمتصفّح): خاصّيّات Inertia في data-page
  const pageOf = async (jar, path) => {
    const r = await fetch(base + path, { redirect: 'manual', headers: { Cookie: jar.ck(), Accept: 'text/html' }, signal: AbortSignal.timeout(60000) })
    const t = await r.text(); let page = null
    const m = t.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s) ?? t.match(/data-page="([^"]*)"/s)
    if (m) { try { page = JSON.parse(m[0].startsWith('<script') ? m[1] : m[1].replaceAll('&quot;', '"').replaceAll('&amp;', '&')) } catch {} }
    return { status: r.status, page, text: t.slice(0, 200) }
  }
  const PAGES = ['/admin/branches', '/admin/products', '/admin/products/create', '/admin/inventory', '/admin/inventory/stocktake', '/admin/inventory/adjustments', '/admin/addons']
  const sample = keys.filter((k) => /^[\x20-\x7e]+$/.test(dict[k]) && dict[k] !== k).slice(0, 5)
  const jar = await login('admin_a')
  for (const lang of ['ar', 'en']) {
    await q('update users set locale = $2 where email = $1', ['admin_a@poc.test', lang])
    try {
      for (const p of PAGES) {
        const x = await pageOf(jar, p)
        const dictPage = p !== '/admin/branches' // صفحات T4 لا تحمل خاصّيّة translations في Laravel أيضًا؛ يُفحص عليها اللغة والاتّجاه فقط
        if (lang === 'ar') check(`عربيّة ${p}: 200، locale=ar، dir=rtl${dictPage ? '، translations=null' : ''}`, x.status === 200 && x.page?.props?.locale === 'ar' && x.page?.props?.dir === 'rtl' && (!dictPage || x.page?.props?.translations === null), { st: x.status, l: x.page?.props?.locale, t: typeof x.page?.props?.translations, h: x.text })
        else if (!dictPage) check(`إنجليزيّة ${p}: 200، locale=en، dir=ltr`, x.status === 200 && x.page?.props?.locale === 'en' && x.page?.props?.dir === 'ltr', { st: x.status, h: x.text })
        else {
          const t = x.page?.props?.translations
          check(`إنجليزيّة ${p}: 200، locale=en، القاموس كلّه (${keys.length} مفتاحًا)`, x.status === 200 && x.page?.props?.locale === 'en' && t && Object.keys(t).length === keys.length, { st: x.status, l: x.page?.props?.locale, n: t && Object.keys(t).length, h: x.text })
          check(`إنجليزيّة ${p}: ${sample.length} مفاتيح مترجَمة فعلًا لا النصّ العربيّ`, !!t && sample.every((k) => t[k] === dict[k] && t[k] !== k), { sample: sample.map((k) => [k, t?.[k]]) })
        }
      }
    } finally { await q('update users set locale = $2 where email = $1', ['admin_a@poc.test', 'ar']) }
  }
  check('سجلّ الخادم المبنيّ بلا ENOENT/استثناء', !/ENOENT|Error:/.test(log), log.slice(-400))
} catch (e) {
  check('اكتمال الفحص بلا استثناء', false, String(e?.stack ?? e))
} finally {
  if (child) { child.kill('SIGTERM'); await new Promise((r) => { child.once('exit', r); setTimeout(r, 5000) }) }
  await q("update users set locale = 'ar' where email = 'admin_a@poc.test'").catch(() => {})
  rmSync(tmp, { recursive: true, force: true })
}
const pass = res.filter(Boolean).length
console.log(`T5LANG TOTAL ${res.length} PASS ${pass} FAIL ${res.length - pass}`)
process.exit(pass === res.length ? 0 : 1)
