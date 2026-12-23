// C2 بند ٥ — المرشّح ب: مكتبة JS (pdfkit + fontkit للتشكيل + bidi-js للاتّجاه). لا يقرأ HTML/CSS: كلُّ قالب يُعاد رسمه بيد.
// النموذج: الإيصال الحراريّ وجدول الفاتورة، من نصّ الورقة نفسها.   node pdfkit.mjs <مجلّد الالتقاط>
import { createRequire } from 'node:module'
import { createWriteStream, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { once } from 'node:events'
import PDFDocument from 'pdfkit'
import bidiFactory from 'bidi-js'
import QRCode from 'qrcode'
const require = createRequire(import.meta.url), { chromium } = require('playwright')
const DIR = process.argv[2], F = resolve(import.meta.dirname, '../../../resources/fonts'), bidi = bidiFactory(), MM = 72 / 25.4
// بياناتُ النموذج: خلايا الجداول وأسطرُها من HTML الملتقَط (المتصفّح هنا قارئُ DOM فقط، خارج القياس)
const b = await chromium.launch(), page = await b.newPage()
const rowsOf = async (n) => { await page.setContent(readFileSync(`${DIR}/${n}.html`, 'utf8')); return page.evaluate(() => { const out = []; const leaf = (e) => e.querySelector('table,div,barcode') === null; for (const e of document.querySelectorAll('tr,div,barcode')) { if (e.tagName === 'BARCODE') out.push({ qr: e.getAttribute('code'), size: +e.getAttribute('size') }); else if (e.tagName === 'TR') { if (![...e.cells].some((c) => c.querySelector('tr'))) out.push({ cells: [...e.cells].map((c) => c.innerText.trim().replace(/\s+/g, ' ')) }) } else if (leaf(e) && !e.closest('tr') && e.innerText.trim()) out.push({ line: e.innerText.trim() }) } return out }) }
const data = { 'receipt80-ar': await rowsOf('receipt80-ar'), 'invoice-long-ar': await rowsOf('invoice-long-ar') }; await b.close()
/** سطرٌ مختلطُ الاتّجاه: مستوياتُ UAX#9 ← مقاطعُ مرتّبةٌ بصريًّا، وكلُّ مقطعٍ يشكّله fontkit */
function runs(s, dir = 'rtl') {
  const { levels } = bidi.getEmbeddingLevels(s, dir), segs = []; for (let i = 0; i < s.length; ) { let j = i; while (j < s.length && levels[j] === levels[i]) j++; segs.push({ s: s.slice(i, j), l: levels[i] }); i = j }
  for (let l = Math.max(0, ...levels); l > 0; l--) for (let i = 0; i < segs.length; i++) if (segs[i].l >= l) { let j = i; while (j < segs.length && segs[j].l >= l) j++; segs.splice(i, j - i, ...segs.slice(i, j).reverse()); i = j }
  return segs
}
const res = {}
for (const [name, rows] of Object.entries(data)) {
  const strip = name.startsWith('receipt'), W = (strip ? 80 : 210) * MM, m = (strip ? 3 : 13) * MM, size = strip ? 8 : 9, ms = []
  for (let k = 0; k < 3; k++) {
    const t0 = performance.now(), draw = async (height) => {
      const doc = new PDFDocument({ size: [W, height], margin: 0, bufferPages: true }), file = createWriteStream(`${DIR}/${name}.pdfkit.pdf`); doc.pipe(file); doc.registerFont('r', `${F}/IBMPlexSansArabic-Regular.ttf`); doc.font('r').fontSize(size); let y = 4 * MM
      const put = (s, x0, w, align) => { const rs = runs(s), tw = rs.reduce((a, r) => a + doc.widthOfString(r.s), 0); let x = align === 'c' ? x0 + (w - tw) / 2 : align === 'l' ? x0 : x0 + w - tw; for (const r of rs) { doc.text(r.s, x, y, { lineBreak: false }); x += doc.widthOfString(r.s) } }
      for (const r of rows) {
        if (y > height - 16 * MM && !strip) { doc.addPage(); y = 14 * MM }
        if (r.qr) { const side = 25 * MM * r.size; doc.image(await QRCode.toBuffer(r.qr, { margin: 0, scale: 6 }), (W - side) / 2, y, { width: side }); y += side + 6 } else if (r.line) { put(r.line.split('\n')[0], m, W - 2 * m, strip ? 'c' : 'r'); y += size * 1.7 } else { const n = r.cells.length, cw = (W - 2 * m) / n; r.cells.forEach((s, i) => put(s, W - m - (i + 1) * cw, cw, i === n - 1 && n > 1 ? 'l' : 'r')); y += size * 1.8 }
      }
      doc.end(); await once(file, 'finish'); return y
    }
    if (strip) { const y = await draw(2000 * MM); await draw(y + 4 * MM) } else await draw(297 * MM)
    ms.push(performance.now() - t0)
  }
  res[name] = { ms: +ms.sort((a, c) => a - c)[1].toFixed(1), bytes: readFileSync(`${DIR}/${name}.pdfkit.pdf`).length }
}
res.rssMB = Math.round(process.memoryUsage().rss / 1048576); writeFileSync(`${DIR}/pdfkit.json`, JSON.stringify(res, null, 1)); console.log(JSON.stringify(res))
