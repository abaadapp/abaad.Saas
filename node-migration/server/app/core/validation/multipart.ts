/** C1 — ‎multipart/form-data‎ كما يفسّره PHP (rfc1867) ثمّ Symfony FileBag: الحقول بترتيبها وأقواسها، والملفّات بأخطائها، وحقلُ الملفّ الفارغ null */
import { UPLOAD_ERR, UploadedFile } from './files.js'
import { registerVariable } from './normalise.js'
import { PhpArray, fromBytes } from './php.js'

export type Limits = { maxFile: number; maxFiles: number }
/** معامل رأسٍ مقتبَس أو مفرد: ‎name="a\"b"‎ */
function param(head: string, name: string): string | null {
  const m = new RegExp(`(?:^|;)\\s*${name}=(?:"((?:\\\\.|[^"\\\\])*)"|([^;\\s]*))`, 'i').exec(head)
  return m ? (m[1] !== undefined ? m[1].replace(/\\(["\\])/g, '$1') : m[2]) : null
}
export function boundaryOf(contentType: string): string | null {
  return param(contentType, 'boundary') || null
}
export function parseMultipart(
  body: Buffer,
  boundary: string,
  { maxFile, maxFiles }: Limits
): { fields: PhpArray; files: PhpArray } {
  const fields = new PhpArray()
  const files = new PhpArray()
  const mark = Buffer.from(`--${boundary}`)
  const next = Buffer.from(`\r\n--${boundary}`)
  let at = body.indexOf(mark)
  let uploads = 0
  let formMax = 0
  while (at >= 0) {
    at += mark.length
    if (body[at] === 45 && body[at + 1] === 45) break // --boundary--
    const start = body.indexOf('\r\n', at)
    const headEnd = start < 0 ? -1 : body.indexOf('\r\n\r\n', start)
    if (headEnd < 0) break
    const end = body.indexOf(next, headEnd + 2)
    const data = body.subarray(headEnd + 4, Math.max(headEnd + 4, end < 0 ? body.length : end))
    const heads = new Map(
      fromBytes(body.subarray(start + 2, headEnd))
        .replace(/\r\n[ \t]+/g, ' ')
        .split('\r\n')
        .map((l) => {
          const i = l.indexOf(':')
          return [l.slice(0, i).trim().toLowerCase(), l.slice(i + 1).trim()] as const
        })
    )
    const disp = heads.get('content-disposition') ?? ''
    const name = param(disp, 'name')
    const filename = param(disp, 'filename')
    at = end < 0 ? -1 : end + 2
    if (name === null) continue
    if (filename === null) {
      const value = fromBytes(data)
      if (name === 'MAX_FILE_SIZE') formMax = Number(value) || 0
      registerVariable(fields, name, value)
      continue
    }
    // حقلُ ملفٍّ لم يُختر له شيء: UPLOAD_ERR_NO_FILE ⇐ FileBag تجعله null
    if (filename === '') {
      registerVariable(files, name, null)
      continue
    }
    if (++uploads > maxFiles) continue
    const error =
      data.length > maxFile
        ? UPLOAD_ERR.INI_SIZE
        : formMax && data.length > formMax
          ? UPLOAD_ERR.FORM_SIZE
          : end < 0
            ? UPLOAD_ERR.PARTIAL
            : UPLOAD_ERR.OK
    registerVariable(
      files,
      name,
      new UploadedFile({
        name: filename,
        clientMime: heads.get('content-type') ?? null,
        error,
        ...(error ? { path: '' } : { bytes: Buffer.from(data) }),
      })
    )
  }
  return { fields, files }
}
