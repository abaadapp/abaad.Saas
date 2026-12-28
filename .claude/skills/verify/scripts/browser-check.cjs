#!/usr/bin/env node
// Opens real screens in Chromium and fails on what a user would see broken.
//
//   node .claude/skills/verify/scripts/browser-check.cjs --as admin --out <folder> /admin/products /pos
//   options: --phone (390x844)  --lang en  --allow-redirect  --base http://127.0.0.1:8090  --budget 500 (ms, reported, never fails)
//
// Fails on: HTTP >= 400, any redirect away from the path asked for, an uncaught page error, a failed same-origin request, sideways scrolling.
// It proves that a screen opens. An action (save, sell, print) needs its own steps and a look at the resulting data.
const { chromium } = require('playwright')
const fs = require('fs'), path = require('path')
const args = process.argv.slice(2), opt = { as: 'admin', out: '', base: 'http://127.0.0.1:8090', budget: 500, phone: false, redirect: false, lang: '' }, urls = []
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--phone') opt.phone = true
  else if (args[i] === '--allow-redirect') opt.redirect = true
  else if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i]
  else urls.push(args[i])
}
if (!urls.length || !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(opt.base)) { console.error('Give at least one path; --base must be this machine.'); process.exit(2) }
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: opt.phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 2, hasTouch: opt.phone })
  const page = await ctx.newPage()
  let problems = []
  page.on('pageerror', (e) => problems.push('page error: ' + e.message.slice(0, 200)))
  page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(opt.base)) problems.push(`${r.status()} ${r.url().slice(opt.base.length)}`) })
  await page.goto(`${opt.base}/demo-login/${opt.as}`, { waitUntil: 'networkidle' })
  // The sign-in screen is "/": being left there means the account was refused, and every later "200" would be that screen.
  if (new URL(page.url()).pathname === '/') problems.push('the demo account was refused')
  if (problems.length) { console.log('FAIL sign-in', problems.join(' | ')); await browser.close(); process.exit(1) }
  if (opt.lang) {
    const token = decodeURIComponent((await ctx.cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value ?? '')
    await ctx.request.post(`${opt.base}/language`, { headers: { 'X-XSRF-TOKEN': token }, form: { locale: opt.lang } })
  }
  let failed = 0
  if (opt.out) fs.mkdirSync(opt.out, { recursive: true })
  for (const url of urls) {
    problems = []
    const res = await page.goto(opt.base + url, { waitUntil: 'networkidle' })
    const landed = new URL(page.url()).pathname
    if (!opt.redirect && landed !== new URL(opt.base + url).pathname) problems.push('sent to ' + landed)
    const lang = await page.evaluate(() => document.documentElement.lang)
    if (opt.lang && lang !== opt.lang) problems.push(`shown in "${lang}", not "${opt.lang}"`)
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    if (wide > 1) problems.push(`scrolls sideways by ${wide}px`)
    const ttfb = Math.round(await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return n.responseStart - n.requestStart }))
    if (opt.out) await page.screenshot({ path: path.join(opt.out, (url.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home') + (opt.phone ? '-phone' : '') + '.png') })
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${res.status()} ${url} -> ${page.url().slice(opt.base.length)} server ${ttfb}ms${ttfb > opt.budget ? ' OVER ' + opt.budget : ''} ${problems.join(' | ')}`)
    failed += problems.length ? 1 : 0
  }
  await browser.close()
  process.exit(failed ? 1 : 0)
})()
