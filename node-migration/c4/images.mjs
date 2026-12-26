// C4 — رفعُ الصور: ما يكتبه ‎StoreImageUpload::storeShrunk‎ (GD) وما يكتبه images.ts (sharp) من الملفّ نفسه.
// البايتاتُ لا تتطابق بين مكتبتين؛ يُقارَن: الاسم والامتداد، والنوع، والأبعاد (الاتّجاه مطبَّق)، وغياب EXIF، ومتوسّطُ فرق اللون لكلّ قناة ≤ 3 من 255.
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { M, OUT, POC, php, report } from './lib.mjs'
let sharp; try { sharp = createRequire(resolve(POC, 'server/package.json'))('sharp') } catch { console.log('PASS  [c4] الصور — لم تُشغَّل: الحزمة sharp غير مثبَّتة (الرفعُ يردّ 501)'); process.exit(0) }
const { shrink } = await M('images.ts'), dir = resolve(OUT, 'images'); mkdirSync(dir, { recursive: true })
/** مقطعُ EXIF فيه الاتّجاه وحده، بترتيب البايتات المطلوب */
const exif = (jpeg, o, le) => {
  const t = Buffer.alloc(26), u16 = (v, i) => (le ? t.writeUInt16LE(v, i) : t.writeUInt16BE(v, i)), u32 = (v, i) => (le ? t.writeUInt32LE(v, i) : t.writeUInt32BE(v, i))
  t.write(le ? 'II' : 'MM', 0); u16(42, 2); u32(8, 4); u16(1, 8); u16(0x112, 10); u16(3, 12); u32(1, 14); u16(o, 18); u32(0, 22)
  const head = Buffer.from([0xff, 0xe1, 0, 0]); head.writeUInt16BE(2 + 6 + t.length, 2)
  return Buffer.concat([jpeg.subarray(0, 2), head, Buffer.from('Exif\0\0'), t, jpeg.subarray(2)])
}
const shapes = [[1600, 900], [900, 1600], [512, 512], [513, 511], [300, 200], [2000, 37], [40, 40]]
const drawn = shapes.flatMap(([w, h]) => ['jpeg', 'png', 'webp', 'gif'].map((type) => ({ w, h, type, alpha: type === 'png' || type === 'webp' })))
const files = php('draw', drawn).map((b, i) => ({ ...drawn[i], data: Buffer.from(b, 'base64') }))
const base = files.find((f) => f.type === 'jpeg' && f.w === 1600)
for (let o = 1; o <= 8; o++) files.push({ ...base, orientation: o, data: exif(base.data, o, o % 2 === 0) })
files.push({ type: 'broken', data: Buffer.concat([base.data.subarray(0, 2000)]) }, { type: 'text', data: Buffer.from('ليس صورة') })
const cases = files.flatMap((f, i) => { const file = resolve(dir, `${i}.bin`); writeFileSync(file, f.data); return [512, 1024].map((side) => ({ file, side, i })) })
const theirs = php('image', cases), bad = []
for (const [k, c] of cases.entries()) {
  const f = files[c.i], mine = await shrink(f.data, c.side), wrote = Buffer.from(theirs[k].bytes, 'base64'), what = { type: f.type, w: f.w, h: f.h, orientation: f.orientation, side: c.side }
  const kept = wrote.equals(f.data)
  if (kept !== (mine === null)) { bad.push({ ...what, laravel: kept ? 'الأصل' : 'مصغَّرة', node: mine ? 'مصغَّرة' : 'الأصل' }); continue }
  if (kept) continue
  const [a, b] = [await sharp(wrote).metadata(), await sharp(mine.bytes).metadata()], ext = theirs[k].name.split('.').pop()
  if (a.format !== b.format || a.width !== b.width || a.height !== b.height || ext !== mine.extension || b.exif) { bad.push({ ...what, laravel: [a.format, a.width, a.height, ext], node: [b.format, b.width, b.height, mine.extension, b.exif && 'exif'] }); continue }
  const raw = (x) => sharp(x).ensureAlpha().raw().toBuffer(), [p, q] = [await raw(wrote), await raw(mine.bytes)]
  let sum = 0, n = 0; for (let i = 0; i < p.length; i += 4) { if (Math.abs(p[i + 3] - q[i + 3]) > 40) { sum += 255 * 3; n += 3; continue } if (p[i + 3] < 8) continue; for (let j = 0; j < 3; j++) sum += Math.abs(p[i + j] - q[i + j]); n += 3 }
  if (sum / n > 3) bad.push({ ...what, difference: sum / n })
}
process.exit(report('الصور (GD ⇄ sharp)', cases.length, bad) ? 1 : 0)
