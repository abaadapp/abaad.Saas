// يفكّ حاوية ZIP إلى أجزائها بالاسم — لمقارنة XLSX جزءًا جزءًا (الضغط والتاريخ وحدهما يختلفان)
import { inflateRawSync, crc32 } from 'node:zlib'
export function unzip(buf) {
  let end = buf.length - 22; while (end >= 0 && buf.readUInt32LE(end) !== 0x06054b50) end--
  if (end < 0) throw new Error('ليست ملفّ zip')
  const n = buf.readUInt16LE(end + 10); let at = buf.readUInt32LE(end + 16); const out = new Map()
  for (let i = 0; i < n; i++) {
    const method = buf.readUInt16LE(at + 10), crc = buf.readUInt32LE(at + 16), size = buf.readUInt32LE(at + 20), nl = buf.readUInt16LE(at + 28), xl = buf.readUInt16LE(at + 30), cl = buf.readUInt16LE(at + 32), off = buf.readUInt32LE(at + 42)
    const name = buf.toString('utf8', at + 46, at + 46 + nl), start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28), raw = buf.subarray(start, start + size), body = method ? inflateRawSync(raw) : raw
    if (crc32(body) !== crc) throw new Error('crc ' + name)
    out.set(name, body.toString('utf8')); at += 46 + nl + xl + cl
  }
  return out
}
/** أوّلُ فرقٍ بين ملفَّي XLSX أو null */
export function xlsxDiff(a, b) {
  const [x, y] = [unzip(a), unzip(b)]
  if ([...x.keys()].join() !== [...y.keys()].join()) return `الأجزاء ${[...x.keys()]} ≠ ${[...y.keys()]}`
  // وقتُ إنشاء الملفّ بالثانية: وجودُه وشكلُه ومنطقتُه يُقارَن، وفرقُه لا يتجاوز دقيقة؛ ثمّ يُوحَّد كي لا يحجب ما بعده
  const core = 'docProps/core.xml', AT = /\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?=\+04:00<)/g
  if (x.has(core)) { const [s, t] = [x, y].map((m) => (m.get(core).match(AT) ?? []).map((v) => Date.parse(v + 'Z'))); if (s.length !== 2 || t.length !== 2 || s.some((v, i) => Math.abs(v - t[i]) > 60000)) return `وقتُ الإنشاء ${x.get(core).slice(-400)} ≠ ${y.get(core).slice(-400)}`; for (const m of [x, y]) m.set(core, m.get(core).replace(AT, 'T')) }
  for (const [k, v] of x) if (v !== y.get(k)) { let i = 0; const w = y.get(k); while (v[i] === w[i]) i++; return `${k}@${i} «${v.slice(Math.max(0, i - 60), i + 60)}» ≠ «${w.slice(Math.max(0, i - 60), i + 60)}»` }
  return null
}
