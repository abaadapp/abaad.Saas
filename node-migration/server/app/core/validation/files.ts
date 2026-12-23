/** C1 — الملفّ المرفوع كما يراه المحقّق (Illuminate\Http\UploadedFile): أبعاده وامتداده ونوعه من بايتاته */
import { statSync, readFileSync } from 'node:fs'
import { guessExtension, sniffMime } from './mime.js'

/** أخطاء الرفع في PHP */
export const UPLOAD_ERR = {
  OK: 0,
  INI_SIZE: 1,
  FORM_SIZE: 2,
  PARTIAL: 3,
  NO_FILE: 4,
  NO_TMP_DIR: 6,
  CANT_WRITE: 7,
  EXTENSION: 8,
} as const
type Source = {
  path?: string
  bytes?: Uint8Array
  name: string
  clientMime?: string | null
  error?: number
}
export class UploadedFile {
  readonly name: string
  readonly clientMime: string
  readonly error: number
  private readonly src: Source
  private cached: Buffer | null = null
  private mime: string | null | undefined
  constructor(src: Source) {
    this.src = src
    // Symfony: الاسم بلا مساره (بالشرطتين)
    this.name = src.name.replace(/\\/g, '/').split('/').pop()!
    this.clientMime = src.clientMime || 'application/octet-stream'
    this.error = src.error ?? 0
  }
  isValid() {
    return this.error === 0
  }
  /** getPath() !== '' — ما فشل رفعه بلا ملفٍّ مؤقّت */
  hasPath() {
    return this.src.path !== undefined ? this.src.path !== '' : this.src.bytes !== undefined
  }
  get path() {
    return this.src.path ?? null
  }
  bytes(): Buffer {
    return (this.cached ??= this.src.bytes
      ? Buffer.from(this.src.bytes)
      : readFileSync(this.src.path!))
  }
  size(): number {
    return this.src.bytes ? this.src.bytes.length : this.src.path ? statSync(this.src.path).size : 0
  }
  mimeType(): string | null {
    return this.mime === undefined ? (this.mime = sniffMime(this.bytes())) : this.mime
  }
  guessExtension(): string | null {
    const m = this.mimeType()
    return m === null ? null : guessExtension(m)
  }
  /** getClientOriginalExtension */
  clientExtension(): string {
    const i = this.name.lastIndexOf('.')
    return i < 0 ? '' : this.name.slice(i + 1)
  }
  /** getimagesize: [عرض، ارتفاع] لـPNG/GIF/JPEG/BMP/WEBP، أو null */
  dimensions(): [number, number] | null {
    const b = this.bytes()
    const sig = b.toString('latin1', 0, 12)
    if (sig.startsWith('\x89PNG\r\n\x1a\n'))
      return b.length >= 25 ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null
    if (sig.startsWith('GIF')) return b.length >= 11 ? [b.readUInt16LE(6), b.readUInt16LE(8)] : null
    if (sig.startsWith('BM') && b.length >= 30) {
      const n = b.readUInt32LE(14)
      if (n === 12) return [b.readUInt16LE(18), b.readUInt16LE(20)]
      return n > 12 && (n <= 64 || n === 108 || n === 124)
        ? [b.readUInt32LE(18), Math.abs(b.readInt32LE(22))]
        : null
    }
    if (sig.startsWith('RIFF') && sig.endsWith('WEBP') && b.length >= 30) {
      const t = b[15]
      if (b.toString('latin1', 12, 15) !== 'VP8') return null
      if (t === 32) return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
      if (t === 76)
        return [
          1 + (b[21] | ((b[22] & 0x3f) << 8)),
          1 + ((b[22] >> 6) | (b[23] << 2) | ((b[24] & 15) << 10)),
        ]
      return t === 88 ? [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)] : null
    }
    if (sig.startsWith('\xff\xd8\xff')) {
      // قراءةٌ مبتورة تعطي صفرًا كما في php_read2
      const u16 = (i: number) => (i + 2 <= b.length ? b.readUInt16BE(i) : 0)
      let i = 2
      while (i + 1 < b.length) {
        const m = b[i + 1]
        if (b[i] !== 0xff || m === 0xff) {
          i++
          continue
        }
        if (m === 0xd9 || m === 0xda) return null
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m))
          return [u16(i + 7), u16(i + 5)]
        const size = u16(i + 2)
        if (size < 2) return null
        i += 2 + size
      }
    }
    return null
  }
  phpString() {
    return this.src.path ?? (this.src.bytes ? '/tmp/phpC1file' : '')
  }
  toCodec() {
    return { $file: { name: this.name } }
  }
}
