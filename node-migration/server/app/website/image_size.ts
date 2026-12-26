/** C9 — ‎getimagesize()‎ لأنواع الصور التي يقبلها المتجر (PNG وJPEG وGIF وWebP وAVIF): العرضُ والارتفاع من الترويسة */
export type Size = { w: number; h: number }
export function imageSize(b: Buffer): Size | null {
  const ok = (w: number, h: number) => (w > 0 && h > 0 ? { w, h } : null)
  if (b.length >= 24 && b.readUInt32BE(0) === 0x89504e47) return ok(b.readUInt32BE(16), b.readUInt32BE(20))
  if (b.length >= 10 && b.toString('latin1', 0, 3) === 'GIF') return ok(b.readUInt16LE(6), b.readUInt16LE(8))
  if (b.length >= 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const kind = b.toString('latin1', 12, 16)
    if (kind === 'VP8 ') return ok(b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff)
    if (kind === 'VP8L') { const n = b.readUInt32LE(21); return ok((n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1) }
    if (kind === 'VP8X') return ok(b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1)
    return null
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8)
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) { i++; continue }
      const m = b[i + 1]
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return ok(b.readUInt16BE(i + 7), b.readUInt16BE(i + 5))
      // PHP يعدّ لكلّ علامةٍ طولًا، ولو كانت ممّا لا طولَ له
      i += m === 0xff ? 1 : 2 + b.readUInt16BE(i + 2)
    }
  return avif(b)
}
type Box = { type: string; at: number; end: number }
function* boxes(b: Buffer, at: number, end: number): Generator<Box> {
  while (at + 8 <= end) {
    const small = b.readUInt32BE(at), wide = small === 1 && at + 16 <= end, size = small === 0 ? end - at : wide ? Number(b.readBigUInt64BE(at + 8)) : small, head = wide ? 16 : 8
    if (size < head || at + size > end) return
    yield { type: b.toString('latin1', at + 4, at + 8), at: at + head, end: at + size }
    at += size
  }
}
/** المقاسُ من ‎ispe‎ التي يحملها العنصرُ الأوّل (pitm ← ipma ← ipco)، قبل أيّ تدوير، كما في libavifinfo التي يستعملها PHP */
function avif(b: Buffer): Size | null {
  if (b.length < 16 || b.toString('latin1', 4, 8) !== 'ftyp') return null
  const top = [...boxes(b, 0, b.length)], brands = b.toString('latin1', 8, Math.min(top[0]?.end ?? 0, 64)), meta = top.find((x) => x.type === 'meta')
  if (!/avi[fs]/.test(brands) || !meta) return null
  const within = [...boxes(b, meta.at + 4, meta.end)], pitm = within.find((x) => x.type === 'pitm'), iprp = within.find((x) => x.type === 'iprp')
  if (!pitm || !iprp) return null
  const main = b[pitm.at] === 0 ? b.readUInt16BE(pitm.at + 4) : b.readUInt32BE(pitm.at + 4), parts = [...boxes(b, iprp.at, iprp.end)], ipco = parts.find((x) => x.type === 'ipco')
  if (!ipco) return null
  const props = [...boxes(b, ipco.at, ipco.end)]
  for (const a of parts.filter((x) => x.type === 'ipma')) {
    const long = b[a.at] > 0, two = (b[a.at + 3] & 1) === 1
    for (let n = b.readUInt32BE(a.at + 4), i = a.at + 8; n > 0; n--) {
      const item = long ? b.readUInt32BE(i) : b.readUInt16BE(i)
      i += long ? 4 : 2
      for (let k = b[i++]; k > 0; k--, i += two ? 2 : 1) {
        const p = props[(two ? b.readUInt16BE(i) & 0x7fff : b[i] & 0x7f) - 1]
        if (item === main && p?.type === 'ispe') return { w: b.readUInt32BE(p.at + 4), h: b.readUInt32BE(p.at + 8) }
      }
    }
  }
  return null
}
