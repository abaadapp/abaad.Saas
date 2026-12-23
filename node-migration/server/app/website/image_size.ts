/** C9 — ‎getimagesize()‎ لأنواع الصور التي يقبلها المتجر (PNG وJPEG وGIF وWebP): العرضُ والارتفاع من الترويسة */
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
      i += m === 0xff ? 1 : m === 0x01 || (m >= 0xd0 && m <= 0xd9) ? 2 : 2 + b.readUInt16BE(i + 2)
    }
  return null
}
