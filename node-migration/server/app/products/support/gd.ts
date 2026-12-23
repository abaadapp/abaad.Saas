/**
 * C14 — ما تفعله GD ‏2.3.3 في صور المنتجات، بكسلًا ببكسل: القراءةُ إلى ARGB بشفافيّة ٧ بتات، والتدويرُ، وimagecopyresampled (بأعدادها float)،
 * وimagewebp، وملفُّ PNG الذي تُبصَم منه البكسلات (ImageFingerprints::pixels). فكُّ الصيغ وترميزُ WebP من sharp (libjpeg/libpng/libwebp نفسها).
 */
import { createXXHash128 } from 'hash-wasm'
import { constants, deflateSync } from 'node:zlib'
import sharp from 'sharp'

export type Gd = { w: number; h: number; px: Uint32Array; dpi: [number, number]; /** بكسلاتُ صورةٍ ذات لوحٍ تتخطّاها imagecopy */ skip: Uint8Array | null; /** ‏PNG متشابكة: تُكتب بصمتُها متشابكة */ adam7?: boolean }
export type Info = { w: number; h: number; type: 'jpeg' | 'png' | 'webp' | 'gif' | 'other' }
const breathe = () => new Promise<void>((done) => setImmediate(done))
const f = Math.fround
const dpmToDpi = (v: number) => Math.trunc(v * 0.0254 + 0.5), dpiToDpm = (v: number) => Math.trunc(v / 0.0254 + 0.5)

// ───────── القراءة ─────────
/** أجزاءُ PNG قبل بياناتها: ما تأخذه GD منها غيرَ البكسلات */
function pngHead(b: Buffer) {
  const out = { depth: b[24], color: b[25], adam7: b[28] === 1, dpi: [96, 96] as [number, number], plte: null as Buffer | null, trns: null as Buffer | null }
  for (let at = 8; at + 12 <= b.length; ) {
    const n = b.readUInt32BE(at), name = b.toString('latin1', at + 4, at + 8), data = b.subarray(at + 8, at + 8 + n)
    if (name === 'IDAT') break
    if (name === 'pHYs' && data[8] === 1) out.dpi = [dpmToDpi(data.readUInt32BE(0)), dpmToDpi(data.readUInt32BE(4))]
    if (name === 'PLTE') out.plte = data
    if (name === 'tRNS') out.trns = data
    at += 12 + n
  }
  return out
}
/** أقسامُ JPEG قبل البيانات: الكثافةُ من JFIF، وعددُ المكوّنات، ووسمُ Adobe */
function jpegHead(b: Buffer) {
  const out = { dpi: [96, 96] as [number, number], parts: 0, adobe: false }
  for (let at = 2; at + 4 <= b.length && b[at] === 0xff; ) {
    const marker = b[at + 1]
    if (marker === 0xff) { at++; continue }
    if (marker === 0xda || marker === 0xd9) break
    const n = b.readUInt16BE(at + 2), d = b.subarray(at + 4, at + 2 + n)
    if (marker === 0xe0 && n >= 16 && d.toString('latin1', 0, 5) === 'JFIF\0') {
      const x = d.readUInt16BE(8), y = d.readUInt16BE(10)
      if (d[7] === 1) out.dpi = [x, y]
      if (d[7] === 2) out.dpi = [Math.trunc(x * 2.54 + 0.5), Math.trunc(y * 2.54 + 0.5)]
    }
    if (marker === 0xee && n >= 14 && d.toString('latin1', 0, 5) === 'Adobe') out.adobe = true
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) out.parts = d[5]
    at += 2 + n
  }
  return out
}
/** ‎imagecreatefrom{jpeg,png,webp}‎ — null لما لا تفتحه */
export async function read(bytes: Buffer, type: Info['type']): Promise<Gd | null> {
  if (type === 'webp' && bytes.toString('latin1', 12, 16) === 'VP8X' && bytes[20] & 2) return null // المتحرّكة لا يفكّها WebPDecodeARGB
  const source = () => sharp(bytes, { ignoreIcc: true, failOn: type === 'jpeg' ? 'none' : 'error', limitInputPixels: false })
  const jpeg = type === 'jpeg' ? jpegHead(bytes) : null, png = type === 'png' ? pngHead(bytes) : null
  try {
    if (jpeg?.parts === 4) return await cmyk(source(), jpeg.dpi)
    const { data, info } = await source().toColourspace('srgb').ensureAlpha().raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true })
    const n = info.width * info.height, px = new Uint32Array(n)
    const opaque = png !== null && (png.color === 0 || png.color === 2) // لونٌ شفّاف واحد في tRNS لا يُنقص بكسلًا في GD
    for (let i = 0, o = 0; i < n; i++, o += 4) px[i] = (((opaque ? 0 : 127 - (data[o + 3] >> 1)) << 24) | (data[o] << 16) | (data[o + 1] << 8) | data[o + 2]) >>> 0
    return { w: info.width, h: info.height, px, dpi: jpeg?.dpi ?? png?.dpi ?? [96, 96], skip: png ? skipped(png, px, data) : null, adam7: png?.adam7 === true && png.color !== 0 && png.color !== 3 }
  } catch {
    return null
  }
}
/** أحبارُ CMYK إلى RGB بمعادلة GD نفسها (CMYKToRGB)، بلا ملفّ ألوان */
async function cmyk(source: ReturnType<typeof sharp>, dpi: [number, number]): Promise<Gd | null> {
  const { data, info } = await source.pipelineColourspace('cmyk').toColourspace('cmyk').raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true })
  if (info.channels !== 4) return null
  const px = new Uint32Array(info.width * info.height), mix = (ink: number, k: number) => Math.trunc(((255 - ink) * (255 - k)) / 255)
  for (let i = 0, o = 0; i < px.length; i++, o += 4) px[i] = (mix(data[o], data[o + 3]) << 16) | (mix(data[o + 1], data[o + 3]) << 8) | mix(data[o + 2], data[o + 3])
  return { w: info.width, h: info.height, px, dpi, skip: null }
}
/** لونُ الشفافيّة في صورة لوح: أوّلُ مدخلٍ شفّافٍ تمامًا، أو الدرجةُ المذكورة في الرماديّة */
function skipped(png: ReturnType<typeof pngHead>, px: Uint32Array, data: Buffer): Uint8Array | null {
  const { color, depth, trns, plte } = png
  if (!trns || (color !== 3 && color !== 0)) return null
  let want: number
  if (color === 3) {
    const at = trns.indexOf(0)
    if (at < 0 || !plte) return null
    want = ((127 << 24) | (plte[at * 3] << 16) | (plte[at * 3 + 1] << 8) | plte[at * 3 + 2]) >>> 0
  } else {
    const v = trns.readUInt16BE(0), g = depth === 16 ? v >> 8 : depth < 8 ? Math.trunc((255 * v) / ((1 << depth) - 1)) : v
    want = (g << 16) | (g << 8) | g
  }
  const out = new Uint8Array(data.length / 4)
  for (let i = 0; i < out.length; i++) if (px[i] === want) out[i] = 1
  return out
}

// ───────── الاتّجاه ─────────
/** StoreImageUpload::orientation — وسمُ EXIF ‏0x0112 من أوّل ٢٥٦ ك.ب، و1 لما سواه */
export function orientation(file: Buffer): number {
  const b = file.subarray(0, 256 * 1024)
  if (b[0] !== 0xff || b[1] !== 0xd8) return 1
  for (let at = 2; at + 4 <= b.length; ) {
    if (b[at] !== 0xff) return 1
    const marker = b[at + 1]
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { at += 2; continue }
    if (marker === 0xda || marker === 0xd9) return 1
    const size = b.readUInt16BE(at + 2)
    if (marker === 0xe1 && b.toString('latin1', at + 4, at + 10) === 'Exif\0\0') return tiff(b.subarray(at + 10, at + 10 + Math.max(0, size - 8)))
    at += 2 + size
  }
  return 1
}
function tiff(t: Buffer): number {
  if (t.length < 8) return 1
  const order = t.toString('latin1', 0, 2)
  if (order !== 'II' && order !== 'MM') return 1
  const u16 = (at: number) => (order === 'II' ? t.readUInt16LE(at) : t.readUInt16BE(at))
  const ifd = order === 'II' ? t.readUInt32LE(4) : t.readUInt32BE(4)
  if (ifd + 2 > t.length) return 1
  for (let i = 0, count = u16(ifd); i < count; i++) {
    const entry = ifd + 2 + i * 12
    if (entry + 12 > t.length) return 1
    if (u16(entry) === 0x0112) { const v = u16(entry + 8); return v >= 1 && v <= 8 ? v : 1 }
  }
  return 1
}
/** StoreImageUpload::oriented — imagerotate ينشئ صورةً جديدة بكثافة ٩٦، وimageflip في مكانها */
export function oriented(im: Gd, to: number): Gd {
  if (to < 2 || to > 8) return im
  const { w, h, px } = im, turned = to > 4, W = turned ? h : w, H = turned ? w : h, out = new Uint32Array(px.length)
  /** بكسلُ المصدر لكلّ موضعٍ في الناتج */
  const from: Record<number, (x: number, y: number) => number> = {
    2: (x, y) => y * w + (w - 1 - x), 3: (x, y) => (h - 1 - y) * w + (w - 1 - x), 4: (x, y) => (h - 1 - y) * w + x,
    5: (x, y) => x * w + y, 6: (x, y) => (h - 1 - x) * w + y, 7: (x, y) => (h - 1 - x) * w + (w - 1 - y), 8: (x, y) => x * w + (w - 1 - y),
  }
  const at = from[to]
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) out[i] = px[at(x, y)]
  return { w: W, h: H, px: out, dpi: to === 2 || to === 4 ? im.dpi : [96, 96], skip: null }
}

// ───────── التصغير ─────────
/** أوزانُ بكسلات المصدر لكلّ بكسلٍ في محورٍ واحد، بحساب float كما في gdImageCopyResampled */
function spans(src: number, dst: number): { at: number; w: number[] }[] {
  return Array.from({ length: dst }, (_, i) => {
    const a = f(f(f(i) * f(src)) / f(dst)), b = f(f(f(i + 1) * f(src)) / f(dst)), weights: number[] = [], start = Math.floor(a)
    let s = a
    do {
      let part: number
      if (Math.floor(s) === Math.floor(a)) {
        part = f(1 - f(s - Math.floor(s)))
        if (part > f(b - a)) part = f(b - a)
        s = Math.floor(s)
      } else if (s === Math.floor(b)) part = f(b - Math.floor(b))
      else part = 1
      weights.push(part)
      s = f(s + 1)
    } while (s < b)
    return { at: start, w: weights }
  })
}
/** StoreImageUpload::fitted — أطولُ ضلعٍ لا يزيد على ‎$side‎ */
export async function fitted(im: Gd, side: number): Promise<Gd> {
  // imagepalettetotruecolor: لونُ الشفافيّة أسودُ شفّاف
  if (im.skip) im = { ...im, px: im.px.map((c, i) => (im.skip![i] ? 0x7f000000 : c)), skip: null }
  const long = Math.max(im.w, im.h)
  if (long <= side) return im
  const scale = side / long, W = Math.max(1, Math.round(im.w * scale)), H = Math.max(1, Math.round(im.h * scale))
  const xs = spans(im.w, W), ys = spans(im.h, H), out = new Uint32Array(W * H), { px, w, h } = im
  const up = (v: number, max: number) => (v >= max + 0.5 ? max : Math.trunc(f(v + 0.5)))
  for (let y = 0, o = 0; y < H; y++) {
    if (y % 64 === 63) await breathe()
    const { at: y0, w: wy } = ys[y]
    for (let x = 0; x < W; x++, o++) {
      const { at: x0, w: wx } = xs[x]
      let r = 0, g = 0, b = 0, a = 0, solid = 0, total = 0
      for (let j = 0; j < wy.length; j++) {
        const row = y0 + j
        for (let i = 0; i < wx.length; i++) {
          const p = f(wx[i] * wy[j]), c = row < h && x0 + i < w ? px[row * w + x0 + i] : 0, alpha = c >>> 24, part = f((127 - alpha) * p)
          r = f(r + f(((c >>> 16) & 255) * part))
          g = f(g + f(((c >>> 8) & 255) * part))
          b = f(b + f((c & 255) * part))
          a = f(a + f(alpha * p))
          solid = f(solid + part)
          total = f(total + p)
        }
      }
      if (total !== 0) { r = f(r / total); g = f(g / total); b = f(b / total); a = f(a / total) }
      if (solid !== 0) { if (total !== 0) solid = f(solid / total); r = f(r / solid); g = f(g / solid); b = f(b / solid) }
      out[o] = ((up(a, 127) << 24) | (up(r, 255) << 16) | (up(g, 255) << 8) | up(b, 255)) >>> 0
    }
  }
  return { w: W, h: H, px: out, dpi: [96, 96], skip: null }
}

// ───────── الكتابة ─────────
/** شفافيّةُ ٧ بتات إلى ٨ كما تكتبها GD */
const alpha8 = (c: number) => { const a = c >>> 24; return 255 - ((a << 1) + (a >> 6)) }
function rgba(im: Gd, skip: Uint8Array | null = null): Buffer {
  const out = Buffer.allocUnsafe(im.px.length * 4)
  for (let i = 0, o = 0; i < im.px.length; i++, o += 4) {
    const c = skip?.[i] ? 0x7f000000 : im.px[i]
    out[o] = (c >>> 16) & 255; out[o + 1] = (c >>> 8) & 255; out[o + 2] = c & 255; out[o + 3] = alpha8(c)
  }
  return out
}
/** ‎imagewebp($image, null, $quality)‎ */
export const webp = (im: Gd, quality: number): Promise<Buffer> =>
  sharp(rgba(im), { raw: { width: im.w, height: im.h, channels: 4 }, limitInputPixels: false }).webp({ quality }).toBuffer()

/** أطوالُ الكتل المخزَّنة التي يكتبها deflate بمستوى 0 حين تُغذّيه libpng سطرًا سطرًا إلى مخزنٍ من 8192 بايتًا (zlib deflate_stored) */
function storedBlocks(rows: number[]): number[] {
  const W = 32768, ROOM = 65536, OUT = 8192, blocks: number[] = []
  let pending = 2, space = OUT, start = 0, end = 0, input = 0
  const drain = () => { const n = Math.min(pending, space); pending -= n; space -= n }
  /** نداءُ deflate واحد. true = انتهى */
  const deflate = (finish: boolean): boolean => {
    drain()
    if (space === 0) return false
    for (;;) {
      if (space < 5) break
      const have = space - 5, left = end - start, all = left + input, len = Math.min(65535, all, have)
      if (len < W && ((len === 0 && !finish) || !finish || len !== all)) break
      const last = finish && len === all
      blocks.push(len)
      space -= 5 + len
      const direct = len - Math.min(left, len)
      start += len - direct
      input -= direct
      if (last) return true
    }
    let have = ROOM - end
    if (input > have && start >= W) { start -= W; end -= W; have += W }
    const take = Math.min(have, input)
    end += take; input -= take
    const room = Math.min(ROOM - 5, 65535), left = end - start
    if (left >= Math.min(room, W) || (finish && input === 0 && left <= room)) {
      const len = Math.min(left, room), last = finish && input === 0 && len === left
      blocks.push(len)
      start += len
      pending += 5 + len
      drain()
      if (last) return true
    }
    return false
  }
  for (const row of rows) {
    input = row
    while (input > 0) { deflate(false); if (space === 0) space = OUT }
  }
  while (!deflate(true)) if (space === 0) space = OUT
  return blocks
}
/** ‎imagejpeg($image, null, $quality)‎ — ترويسةُ GD (ورقمُ libjpeg فيها رقمُ المرجع؛ نصٌّ لا أثرَ له) ثمّ ما يكتبه libjpeg بجداول هوفمان المعتادة */
export async function jpeg(im: Gd, quality: number): Promise<Buffer> {
  const rgb = Buffer.allocUnsafe(im.px.length * 3)
  for (let i = 0, o = 0; i < im.px.length; i++, o += 3) { const c = im.px[i]; rgb[o] = (c >>> 16) & 255; rgb[o + 1] = (c >>> 8) & 255; rgb[o + 2] = c & 255 }
  const body = await sharp(rgb, { raw: { width: im.w, height: im.h, channels: 3 }, limitInputPixels: false }).jpeg({ quality, mozjpeg: false, optimiseCoding: false, chromaSubsampling: '4:2:0' }).toBuffer()
  const jfif = Buffer.from('ffe000104a46494600010101000000000000', 'hex'), said = Buffer.from(`CREATOR: gd-jpeg v1.0 (using IJG JPEG v62), quality = ${quality}\n`, 'latin1')
  jfif.writeUInt16BE(im.dpi[0], 12); jfif.writeUInt16BE(im.dpi[1], 14)
  return Buffer.concat([body.subarray(0, 2), jfif, Buffer.from([0xff, 0xfe, 0, said.length + 2]), said, body.subarray(2)])
}
/** ‎imagepng($image, null, 7)‎ — البكسلاتُ والمرشِّحاتُ نفسها؛ وضغطُ zlib في Node يخالف zlib النظام بأقلّ من ١٪ في الطول */
export const png7 = async (im: Gd): Promise<Buffer> => {
  const raw = im.adam7 ? await interlaced(rgba(im), im) : { raw: await filtered(rgba(im), im.w, im.h) }
  return container(im, deflateSync(raw.raw, { level: 7, strategy: constants.Z_FILTERED }))
}
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
/** سطورُ PNG بمرشِّحاتها: libgd النظام يتجاهل PNG_NO_FILTER، فتختار libpng لكلّ سطرٍ أصغرَ مجموعٍ مطلق (none ثمّ sub ثمّ up ثمّ avg ثمّ paeth) */
async function filtered(pixels: Buffer, w: number, h: number, whole = { w, h }): Promise<Buffer> {
  const n = w * 4, raw = Buffer.alloc((n + 1) * h), tries = [0, 1, 2, 3, 4].map(() => new Uint8Array(n))
  const cost = (v: number) => (v < 128 ? v : 256 - v)
  // عرضُ بكسلٍ واحد لا يسارَ له، وسطرٌ وحيد لا فوقَ له
  const allowed = [0, 1, 2, 3, 4].filter((k) => k === 0 || (k === 1 ? whole.w > 1 : k === 2 ? whole.h > 1 : whole.w > 1 && whole.h > 1))
  for (let y = 0; y < h; y++) {
    if (y % 128 === 127) await breathe()
    const at = y * n, sums = [0, 0, 0, 0, 0]
    for (let i = 0; i < n; i++) {
      const v = pixels[at + i], a = i < 4 ? 0 : pixels[at + i - 4], b = y ? pixels[at + i - n] : 0, c = i < 4 || !y ? 0 : pixels[at + i - n - 4]
      const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c)
      const now = [v, v - a, v - b, v - ((a + b) >> 1), v - (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)]
      for (let k = 0; k < 5; k++) sums[k] += cost((tries[k][i] = now[k] & 255))
    }
    let best = 0
    for (const k of allowed) if (sums[k] < sums[best]) best = k
    raw[y * (n + 1)] = best
    raw.set(tries[best], y * (n + 1) + 1)
  }
  return raw
}
/** مرّاتُ Adam7 السبع، كلٌّ منها صورةٌ صغيرة بمرشِّحاتها */
async function interlaced(pixels: Buffer, im: Gd): Promise<{ raw: Buffer; rows: number[] }> {
  const parts: Buffer[] = [], rows: number[] = []
  for (const [x0, y0, dx, dy] of [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]]) {
    const w = Math.ceil((im.w - x0) / dx), h = Math.ceil((im.h - y0) / dy)
    if (w <= 0 || h <= 0) continue
    const small = Buffer.allocUnsafe(w * h * 4)
    for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) small.writeUInt32LE(pixels.readUInt32LE(((y0 + y * dy) * im.w + x0 + x * dx) * 4), o)
    parts.push(await filtered(small, w, h, im))
    for (let y = 0; y < h; y++) rows.push(1 + w * 4)
  }
  return { raw: Buffer.concat(parts), rows }
}
/** ‎imagepng($im, $file, 0, PNG_NO_FILTER)‎ مع imagesavealpha */
export async function png0(im: Gd): Promise<Buffer> {
  const { raw, rows } = im.adam7 ? await interlaced(rgba(im), im) : { raw: await filtered(rgba(im, im.skip), im.w, im.h), rows: Array<number>(im.h).fill(1 + im.w * 4) }, size = raw.length
  let info = 7
  if (size <= 16384) {
    for (let half = 16384; size + 262 <= half && info > 1; half >>= 1) info--
    for (let half = 1 << (info + 7); info > 0 && size <= half; half >>= 1) info--
  }
  const head = Buffer.from([(info << 4) | 8, 0])
  head[1] = (31 - ((head[0] << 8) % 31)) % 31
  const parts: Buffer[] = [head], blocks = storedBlocks(rows)
  let at = 0
  for (const [i, len] of blocks.entries()) {
    const h = Buffer.alloc(5)
    h[0] = i === blocks.length - 1 ? 1 : 0
    h.writeUInt16LE(len, 1)
    h.writeUInt16LE(~len & 0xffff, 3)
    parts.push(h, raw.subarray(at, (at += len)))
  }
  let a = 1, b = 0
  for (let i = 0; i < size; ) { for (const stop = Math.min(size, i + 3800); i < stop; i++) { a += raw[i]; b += a } a %= 65521; b %= 65521 }
  const tail = Buffer.alloc(4)
  tail.writeUInt32BE(((b << 16) | a) >>> 0)
  return container(im, Buffer.concat([...parts, tail]))
}
/** أجزاءُ الملفّ كما تكتبها GD، والبياناتُ في قطعٍ من 8192 بايتًا */
function container(im: Gd, z: Buffer): Buffer {
  const chunk = (name: string, data: Buffer) => {
    const out = Buffer.allocUnsafe(12 + data.length)
    out.writeUInt32BE(data.length, 0); out.write(name, 4, 'latin1'); data.copy(out, 8)
    out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length)
    return out
  }
  const ihdr = Buffer.alloc(13), phys = Buffer.alloc(9)
  ihdr.writeUInt32BE(im.w, 0); ihdr.writeUInt32BE(im.h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[12] = im.adam7 ? 1 : 0
  phys.writeUInt32BE(dpiToDpm(im.dpi[0]), 0); phys.writeUInt32BE(dpiToDpm(im.dpi[1]), 4); phys[8] = 1
  const idat: Buffer[] = []
  for (let i = 0; i < z.length; i += 8192) idat.push(chunk('IDAT', z.subarray(i, i + 8192)))
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('pHYs', phys), ...idat, chunk('IEND', Buffer.alloc(0))])
}
export async function fingerprint(im: Gd): Promise<string> {
  const hash = await createXXHash128(0, 0)
  return 'png0-xxh128:' + hash.init().update(await png0(im)).digest('hex')
}
