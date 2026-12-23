/** C1 — الملفّ المرفوع كما يراه المحقّق (Illuminate\Http\UploadedFile): أبعاده وامتداده ونوعه من بايتاته */
import { statSync, readFileSync } from 'node:fs'
import { guessExtension, sniffMime } from './mime.js'

/** أخطاء الرفع في PHP */
export const UPLOAD_ERR = { OK: 0, INI_SIZE: 1, FORM_SIZE: 2, PARTIAL: 3, NO_FILE: 4, NO_TMP_DIR: 6, CANT_WRITE: 7, EXTENSION: 8 } as const
type Source = { path?: string; bytes?: Uint8Array; name: string; clientMime?: string | null; error?: number }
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
  isValid() { return this.error === 0 }
  /** getPath() !== '' — ما فشل رفعه بلا ملفٍّ مؤقّت */
  hasPath() { return this.src.path !== undefined ? this.src.path !== '' : this.src.bytes !== undefined }
  get path() { return this.src.path ?? null }
  bytes(): Buffer { return (this.cached ??= this.src.bytes ? Buffer.from(this.src.bytes) : readFileSync(this.src.path!)) }
  size(): number { return this.src.bytes ? this.src.bytes.length : this.src.path ? statSync(this.src.path).size : 0 }
  mimeType(): string | null { return this.mime === undefined ? (this.mime = sniffMime(this.bytes())) : this.mime }
  guessExtension(): string | null { const m = this.mimeType(); return m === null ? null : guessExtension(m) }
  /** getClientOriginalExtension */
  clientExtension(): string { const i = this.name.lastIndexOf('.'); return i < 0 ? '' : this.name.slice(i + 1) }
  phpString() { return this.src.path ?? '' }
  toCodec() { return { $file: { name: this.name } } }
}
