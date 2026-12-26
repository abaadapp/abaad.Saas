// C15 — مطابقةُ رمز QR وحدةً وحدة مع mpdf/qrcode: كلُّ إصدار، والمستوياتُ الأربعة، والأنواعُ الثلاثة، وعربيّ
import './ts.mjs'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
const { qr, Qr } = await import('../server/app/pdf/native/qr.ts'), md5 = (x) => createHash('md5').update(x).digest('hex')
let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n, pick = (s, n) => Array.from({ length: n }, () => s[rnd(s.length)]).join('')
const v = []; const add = (t, l) => v.push([t, l])
for (const l of 'LMQH') { for (const n of [1, 2, 3, 7, 8, 17, 25, 40, 60, 90, 130, 180, 240, 330, 450, 600, 800, 1000, 1200]) { add(pick('0123456789', n), l); add(pick('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:', n), l); add(pick('abcdefXYZ/:.?=&0123', n), l) } add(pick('شركةالواحةمتجر ١٢٣', 60), l) }
for (let i = 0; i < 220; i++) add(`https://abaadapp.om/i/${pick('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 22)}`, 'M')
for (let i = 0; i < 120; i++) add(Buffer.from(pick('ABCDEF0123456789', 120)).toString('base64'), 'M')
const out = spawnSync('php', [import.meta.dirname + '/qr.php'], { input: v.map(([t, l]) => JSON.stringify([Buffer.from(t).toString('base64'), l])).join('\n') + '\n', maxBuffer: 1e9 }), lines = out.stdout.toString().trim().split('\n')
if (lines.length !== v.length) { console.log(out.stderr.toString().slice(0, 800), lines.at(-1).slice(0, 400)); process.exit(1) }
let bad = 0, svgs = 0
v.forEach(([t, l], i) => { const [n, h, sv] = JSON.parse(lines[i]), q = qr(t, l); let o = ''; for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) o += q.dark(x, y) ? '1' : '0'
  const e = n !== q.size ? `مقاس ${n}≠${q.size}` : h !== md5(o) ? 'وحدات' : sv && sv !== md5(Qr.svg(t, Buffer.byteLength(t) % 2 ? 240 : 200)) ? 'svg' : null; if (sv) svgs++
  if (e && ++bad <= 8) console.log(`✗ ${l} ${t.slice(0, 40)} (${t.length}): ${e}`) })
console.log(`C15-QR ${v.length - bad}/${v.length} (منها ${svgs} SVG)`); process.exit(bad ? 1 : 0)
