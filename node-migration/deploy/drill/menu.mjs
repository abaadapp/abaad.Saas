// كلُّ عنصرٍ في القائمة الجانبيّة يُضغط كما يضغطه صاحبُه: تفتح صفحتُه، ويُضيء هو وحده، بلا خطأ. على النسخة المعزولة وحدها.   PW_FILE=… node menu.mjs <بريدٌ>…
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright'), B = 'https://app.abaadapp.om', PW = readFileSync(process.env.PW_FILE, 'utf8').trim(); let bad = 0
const b = await chromium.launch({ args: ['--host-resolver-rules=MAP *.abaadapp.om 127.0.0.1'] })
await Promise.all(process.argv.slice(2).map(async (email) => {
  const p = await (await b.newContext({ ignoreHTTPSErrors: true, locale: 'ar', viewport: { width: 1366, height: 900 } })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('response', (r) => { if (r.status() >= 400 && r.status() !== 409 && !/favicon|(avatars|logos)\/fill/.test(r.url())) errs.push(`${r.status()} ${new URL(r.url()).pathname}`) })
  await p.goto(B + '/login'); await p.fill('input[type=email], input[name=email]', email); await p.fill('input[type=password]', PW); await p.click('button[type=submit]'); await p.waitForURL(/admin/, { timeout: 30000 }); await p.waitForLoadState('networkidle')
  const paths = await p.locator('a.ui-nav-link').evaluateAll((l) => l.map((a) => new URL(a.href).pathname)); let fine = 0
  for (const x of paths) { errs.length = 0; const a = p.locator(`a.ui-nav-link[href$="${x}"]`).first(); if (!(await a.count())) continue; await a.evaluate((e) => e.click()); await p.waitForURL((u) => u.pathname === x, { timeout: 15000 }).catch(() => {}); await p.waitForLoadState('networkidle'); await p.waitForTimeout(250)
    const lit = await p.locator('a.ui-nav-link.is-active').evaluateAll((l) => l.map((e) => new URL(e.href).pathname)), at = new URL(p.url()).pathname, good = at === x && lit.length === 1 && lit[0] === x && !errs.length; if (good) fine++; else { bad++; console.log(`FAIL  ${email} ${x}: فُتحت ${at}، والمضيء ${lit.join(' ') || 'لا شيء'} ${errs.slice(0, 2).join(' | ')}`) } }
  console.log(`PASS  ${email}: ${fine} من ${paths.length}`) }))
await b.close(); process.exit(bad ? 1 : 0)
