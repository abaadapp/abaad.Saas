// شاشةٌ مفتوحةٌ من قبل التركيب تبقى تعمل بعده، وبعد الرجوع: تنتقل بين الأقسام بلا خطأٍ ولا شاشةٍ بيضاء. على النسخة المعزولة وحدها.
//   DRILL_DIR=… PW_FILE=… INSTALL='bash …/install.sh' node tab.mjs
import { exec } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright'), B = 'https://app.abaadapp.om', I = process.env.INSTALL, PW = readFileSync(process.env.PW_FILE, 'utf8').trim(), run = (x) => new Promise((r) => exec(x, { maxBuffer: 1e8 }, (e, o, z) => r(o + z)))
if (!/127\.0\.0\.1/.test(/^META_GRAPH_URL=(.*)$/m.exec(readFileSync(process.env.DRILL_DIR + '/abaad/.env', 'utf8'))?.[1] ?? '')) throw new Error('not an isolated copy')
let bad = 0; const ok = (w, p, m = '') => { if (!p) bad++; console.log(`${p ? 'PASS' : 'FAIL'}  ${w}${p ? '' : '  ' + m}`) }
const b = await chromium.launch({ args: ['--host-resolver-rules=MAP *.abaadapp.om 127.0.0.1'] }), open = async () => { const x = await b.newContext({ ignoreHTTPSErrors: true, locale: 'ar' }), p = await x.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); // 409: النسخةُ تبدّلت فتُحمَّل الصفحةُ كاملةً وحدها مرّةً. وصورُ الموظفين في بذرة النسخة أسماءٌ بلا ملفّات
  p.on('response', (r) => { if (r.status() >= 400 && r.status() !== 409 && !/favicon|avatars\/fill/.test(r.url())) p.errs.push(`${r.status()} ${new URL(r.url()).pathname}`) })
  await p.goto(B + '/login'); await p.fill('input[type=email], input[name=email]', 'admin_a@poc.test'); await p.fill('input[type=password]', PW); await p.click('button[type=submit]'); await p.waitForURL(/admin/, { timeout: 30000 }); await p.waitForLoadState('networkidle'); return p }
/** ينتقل كما ينتقل التاجر: برابطٍ في الشاشة، لا بعنوانٍ يُكتب */
const go = async (p, path) => { p.errs.length = 0; const n = await p.locator(`a[href$="${path}"]`).count(); if (n) await p.locator(`a[href$="${path}"]`).first().evaluate((a) => a.click()); else await p.evaluate((h) => { const a = document.querySelector('a[href*="/admin/"]'); a.click() }, path); if (n) await p.waitForURL((u) => u.pathname === path, { timeout: 20000 }).catch(() => {}); await p.waitForLoadState('networkidle'); await p.waitForTimeout(500); return { n, at: new URL(p.url()).pathname, text: (await p.locator('main, #app').first().innerText().catch(() => '')).length, errs: [...p.errs] } }
const walk = async (who, p, paths) => { for (const x of paths) { const r = await go(p, x); ok(`${who}: ${x}`, r.n && r.at === x && r.text > 80 && !r.errs.length, JSON.stringify(r)) } }
const one = await open(), two = await open(), PATHS = (await one.locator('a[href*="/admin/"]').evaluateAll((l) => [...new Set(l.map((a) => new URL(a.href).pathname))])).filter((x) => /^\/admin\/[a-z/-]+$/.test(x)); console.log(`${PATHS.length} رابطًا في القائمة`)
const A = PATHS.slice(1, 4), C = PATHS.slice(4, 8), E = PATHS.slice(8, 12)
await walk('قبل التركيب', one, A); console.log((await run(`${I} go`)).trim().split('\n').pop()); await walk('مفتوحةٌ من قبل، بعد التركيب', one, C); await walk('والثانية', two, [...A, ...E])
const three = await open(); await walk('فُتحت على الجديدة', three, C); console.log((await run(`${I} back`)).trim().split('\n').pop()); await walk('مفتوحةٌ على الجديدة، بعد الرجوع', three, E); await walk('والأولى', one, E)
await b.close(); console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0)
