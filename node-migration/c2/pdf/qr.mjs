// يقرأ رموز QR من صفحات PDF كما يقرؤها ماسح: يرسم الصفحة ثمّ يفكّ الرموز واحدًا بعد واحد
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import jsqr from 'jsqr'
import { PNG } from 'pngjs'
const d = mkdtempSync('/tmp/c2qr-'); execFileSync('pdftoppm', ['-r', '200', '-png', process.argv[2], d + '/p']); const out = []
for (const f of readdirSync(d)) { const p = PNG.sync.read(readFileSync(`${d}/${f}`)), decode = jsqr.default ?? jsqr
  for (let i = 0; i < 4; i++) { const r = decode(new Uint8ClampedArray(p.data), p.width, p.height); if (!r) break; out.push(r.data); const xs = [r.location.topLeftCorner, r.location.topRightCorner, r.location.bottomLeftCorner, r.location.bottomRightCorner]; const [x0, x1, y0, y1] = [Math.min(...xs.map((c) => c.x)), Math.max(...xs.map((c) => c.x)), Math.min(...xs.map((c) => c.y)), Math.max(...xs.map((c) => c.y))].map(Math.round); for (let y = Math.max(0, y0); y < Math.min(p.height, y1); y++) for (let x = Math.max(0, x0); x < Math.min(p.width, x1); x++) p.data.fill(255, (y * p.width + x) * 4, (y * p.width + x) * 4 + 4) } }
rmSync(d, { recursive: true }); console.log(JSON.stringify(out))
