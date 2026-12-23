// C2 بند ٥ — المرشّح أ: HTML القوالب نفسُه ← Chromium (بلا تعديل قالب). التحويلات هنا كلُّ ما يلزم فوق ما يفعله MpdfDriver.
//   node chromium.mjs <مجلّد الالتقاط> [--repeat N]
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import QRCode from 'qrcode'
const require = createRequire(import.meta.url), { chromium } = require('playwright')
const DIR = process.argv[2], REPEAT = Number(process.argv[process.argv.indexOf('--repeat') + 1]) || 5, docs = JSON.parse(readFileSync(`${DIR}/docs.json`, 'utf8'))
const FONTS = resolve(import.meta.dirname, '../../../resources/fonts'), b64 = (f) => readFileSync(resolve(FONTS, f)).toString('base64')
const FACES = `<style>@font-face{font-family:ibmplexsansarabic;font-weight:400;src:url(data:font/ttf;base64,${b64('IBMPlexSansArabic-Regular.ttf')})}@font-face{font-family:ibmplexsansarabic;font-weight:700;src:url(data:font/ttf;base64,${b64('IBMPlexSansArabic-Bold.ttf')})}</style>`
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const css = (s) => '"' + s.replace(/["\\\n]/g, ' ') + '"'
/** <barcode type=QR size=s> في mPDF: ضلعُه 25mm × s ومستوى التصحيح كما كُتب */
async function qr(html) {
  const out = []; let at = 0
  for (const m of html.matchAll(/<barcode code="([^"]*)" type="QR" size="([\d.]+)" error="(\w)"\s*\/?>/g)) {
    const side = (25 * Number(m[2])).toFixed(2), svg = await QRCode.toString(unesc(m[1]), { type: 'svg', errorCorrectionLevel: m[3], margin: 4 })
    out.push(html.slice(at, m.index), svg.replace('<svg ', `<svg style="width:${side}mm;height:${side}mm;vertical-align:middle" `)); at = m.index + m[0].length
  }
  return out.join('') + html.slice(at)
}
/** تذييلُ الصفحات: صناديقُ هامش @page (Chromium ≥ 131) بخطّ الورقة نفسه — بدل SetHTMLFooter */
function footer(d) {
  const [number, name] = (d.context ?? '').split(' · '), base = 'font-family:ibmplexsansarabic;color:#8898b3;font-size:7.5pt;vertical-align:top;padding-top:2mm', rtl = d.locale !== 'en'
  if (!d.context) return `@bottom-center{content:counter(page) " / " counter(pages);font-family:ibmplexsansarabic;color:#9ca3af;font-size:8pt;direction:ltr;vertical-align:top;padding-top:2mm;border-top:.4pt solid #e5e7eb;width:100%}`
  const tail = `content:"Page " counter(page) " of " counter(pages) ${css(' - ' + number)};direction:ltr`, who = `content:${css(name ?? '')}`
  return `@bottom-${rtl ? 'right' : 'left'}{${who};${base}}@bottom-${rtl ? 'left' : 'right'}{${tail};${base}}`
}
async function prepare(d, html) {
  let h = (await qr(html)).replace(/<!--abaad:close-->/, '')
  const p = d.preset
  if (d.kind === 'sheet') {
    // هوامشُ mPDF من الإعداد لا من @page القالب؛ والقياسُ والتذييلُ يُكتبان هنا مرّةً
    const [w, hh] = d.landscape ? [p.height, p.width] : [p.width, p.height]
    h = h.replace(/@page\s*\{[^}]*\}/g, '')
    h = `${FACES}<style>@page{size:${w}mm ${hh}mm;margin:${p.top}mm ${p.side}mm ${p.bottom}mm;${p.footer > 0 ? footer(d) : ''}}</style>` + h
  } else {
    const m = d.widthMm <= 60 ? 2 : 3
    h = h.replace(/@page\s*\{[^}]*\}/g, '')
    h = `${FACES}<style>html,body{margin:0;padding:0}</style><div id="strip" style="padding:3mm ${m}mm 2mm;width:${d.widthMm}mm;box-sizing:border-box">${h}</div>`
  }
  // mPDF يقرأ الاتّجاه من إعداده (rtl) لا من HTML
  return `<!doctype html><html dir="${d.locale === 'en' ? 'ltr' : 'rtl'}"><head><meta charset="utf-8"></head><body>${h}</body></html>`
}
const rss = () => { let t = 0; for (const p of readdirSync('/proc').filter((x) => /^\d+$/.test(x))) try { const c = readFileSync(`/proc/${p}/cmdline`, 'utf8'); if (/chrom|headless_shell/.test(c)) t += Number(/Pss:\s+(\d+)/.exec(readFileSync(`/proc/${p}/smaps_rollup`, 'utf8'))?.[1] ?? 0) } catch {} return +(t / 1024).toFixed(0) }
const t0 = performance.now(), browser = await chromium.launch(), launchMs = Math.round(performance.now() - t0), version = browser.version()
const page = await browser.newPage({ javaScriptEnabled: true }); await page.route('**/*', (r) => (r.request().url().startsWith('data:') || r.request().url() === 'about:blank' ? r.continue() : r.abort()))
const res = { version, launchMs, idleMB: rss(), docs: {} }; let peak = 0
for (const [name, d] of Object.entries(docs)) {
  const src = await prepare(d, readFileSync(`${DIR}/${name}.html`, 'utf8')); const ms = []; let bytes
  for (let i = 0; i < REPEAT; i++) {
    const t = performance.now(); await page.emulateMedia({ media: 'print' }); await page.setContent(src, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready)
    if (d.kind === 'strip') { await page.setViewportSize({ width: Math.ceil((d.widthMm / 25.4) * 96), height: 800 }); const px = await page.evaluate(() => document.getElementById('strip').getBoundingClientRect().height); d.h = Math.max(60, Math.ceil((px * 25.4) / 96 * 10) / 10 + 2); bytes = await page.pdf({ width: `${d.widthMm}mm`, height: `${d.h}mm`, margin: { top: 0, bottom: 0, left: 0, right: 0 }, printBackground: true }) }
    else bytes = await page.pdf({ preferCSSPageSize: true, printBackground: true })
    ms.push(performance.now() - t); peak = Math.max(peak, rss())
  }
  writeFileSync(`${DIR}/${name}.src.txt`, await page.evaluate(() => document.body.innerText)) // نصُّ المصدر المرئيّ: مرجعُ المقارنة
  writeFileSync(`${DIR}/${name}.chromium.pdf`, bytes); ms.sort((a, b) => a - b)
  res.docs[name] = { ms: +ms[Math.floor(ms.length / 2)].toFixed(1), firstMs: undefined, bytes: bytes.length, ...(d.h ? { heightMm: d.h } : {}) }
}
res.peakMB = peak; await browser.close(); writeFileSync(`${DIR}/chromium.json`, JSON.stringify(res, null, 1)); console.log(JSON.stringify(res))
