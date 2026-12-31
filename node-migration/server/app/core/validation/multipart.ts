/** C1 — ‎multipart/form-data‎ كما يفسّره PHP (rfc1867) ثمّ Symfony FileBag: الحقول بترتيبها وأقواسها، والملفّات بأخطائها، وحقلُ الملفّ الفارغ null */
import { UPLOAD_ERR, UploadedFile } from './files.js'
import { registerVariable } from './normalise.js'
import { PhpArray, fromBytes } from './php.js'

export type Limits = { maxFile: number; maxFiles: number }
/** ‎isspace()‎ على البايتات: فراغاتُ يونيكود ليست منها */
const SPACE = /[ \t\n\r\v\f]/
const skip = (s: string) => s.replace(/^[ \t\n\r\v\f]+/, '')
/** ‎php_ap_getword‎: ما قبل الفاصل خارج الاقتباس، والباقي بعد الفواصل المتتابعة */
function word(text: string, stop: string): [string, string] {
  let i = 0
  while (i < text.length && text[i] !== stop) {
    const quote = text[i++]
    if (quote !== '"' && quote !== "'") continue
    while (i < text.length && text[i] !== quote)
      i += text[i] === '\\' && text[i + 1] === quote ? 2 : 1
    i++
  }
  let rest = i
  while (text[rest] === stop) rest++
  return [text.slice(0, i), text.slice(rest)]
}
/** ‎php_ap_getword_conf‎: قيمةٌ مقتبَسة (‎" أو '‎) أو حتى أوّل فراغ */
function conf(text: string): string {
  const value = skip(text)
  const quote = value[0] === '"' || value[0] === "'" ? value[0] : ''
  let out = ''
  for (let i = quote ? 1 : 0; i < value.length; i++) {
    if (quote ? value[i] === quote : SPACE.test(value[i])) break
    if (value[i] === '\\' && (value[i + 1] === '\\' || (quote && value[i + 1] === quote))) i++
    out += value[i]
  }
  return out
}
/** معاملات ‎Content-Disposition‎، والمكرَّر آخرُه */
function parameters(head: string): Map<string, string> {
  const out = new Map<string, string>()
  for (let rest = skip(head); rest;) {
    const [pair, after] = word(rest, ';')
    rest = skip(after)
    if (!pair.includes('=')) continue
    const [key, value] = word(pair, '=')
    out.set(key.toLowerCase(), conf(value))
  }
  return out
}
export function boundaryOf(contentType: string): string | null {
  const m = /boundary[^=]*=(?:"([^"]*)"|([^,;]*))/i.exec(contentType)
  return (m && (m[1] ?? m[2])) || null
}
/** أقواسُ اسم حقل الملفّ مغلقةٌ متتابعة، وإلّا تجاهل PHP الملفّ */
function balanced(name: string): boolean {
  let open = 0
  for (let i = 0; i < name.length; i++) {
    if (name[i] === '[') open++
    else if (name[i] === ']') {
      open--
      if (name[i + 1] !== undefined && name[i + 1] !== '[') return false
    }
    if (open < 0) return false
  }
  return open === 0
}
/** أوّلُ موضعٍ يبدأ عنده الحدّ وينتهي الجسم قبل تمامه، أو نهاية الجسم */
function cutBoundary(body: Buffer, from: number, next: Buffer): number {
  for (let at = body.indexOf(10, from); at >= 0; at = body.indexOf(10, at + 1)) {
    if (
      body.length - at < next.length &&
      next.subarray(0, body.length - at).equals(body.subarray(at))
    )
      return at
  }
  return body.length
}
export function parseMultipart(
  body: Buffer,
  boundary: string,
  { maxFile, maxFiles }: Limits
): { fields: PhpArray; files: PhpArray } {
  const fields = new PhpArray()
  const files = new PhpArray()
  const mark = `--${boundary}`
  const next = Buffer.from(`\n${mark}`)
  let at = 0
  let uploads = 0
  let formMax = 0
  let skipFiles = false
  // سطرٌ منتهٍ بـ‎LF‎ (أو CRLF)؛ وما لا ينتهي بهما ليس سطرًا
  const line = (): string | null => {
    const lf = body.indexOf(10, at)
    if (lf < 0) return null
    const text = body.subarray(at, body[lf - 1] === 13 && lf > at ? lf - 1 : lf)
    at = lf + 1
    return fromBytes(text)
  }
  // الحدّ سطرٌ كامل: ‎--boundary--‎ لا يطابقه فيُتجاوَز، وما بعده يُقرأ إن وُجد حدٌّ آخر
  const findBoundary = (): boolean => {
    for (let l = line(); l !== null; l = line()) if (l === mark) return true
    return false
  }
  const headers = (): Map<string, string> => {
    const list: Array<[string, string]> = []
    for (let l = line(); l; l = line()) {
      const colon = SPACE.test(l[0]) ? -1 : l.indexOf(':')
      if (colon >= 0) list.push([l.slice(0, colon).toLowerCase(), skip(l.slice(colon + 1))])
      else if (list.length) list[list.length - 1][1] += l
    }
    return new Map(list.reverse()) // والمكرَّر أوّلُه
  }
  while (findBoundary()) {
    const heads = headers()
    const disp = heads.get('content-disposition')
    if (disp === undefined) continue
    const params = parameters(disp)
    const name = params.get('name') ?? null
    const filename = params.get('filename') ?? null
    // رأسٌ بلا اسم: ‎«Mime headers garbled»‎ يوقف القراءة كلّها
    if (name === null && filename === null) break
    if (name === null) continue
    const end = body.indexOf(next, at)
    // وبلا حدٍّ كامل: بدايةُ حدٍّ في آخر الجسم المبتور لا تُعدّ من القيمة
    const stop = end < 0 ? cutBoundary(body, at, next) : end
    const crlf = stop < body.length && stop > at && body[stop - 1] === 13
    const data = body.subarray(at, crlf ? stop - 1 : stop)
    // والملفُّ يُقفَز كما تُقفَز القيمة: قراءتُه سطرًا سطرًا حتى الحدّ التالي كانت تصنع من ملفٍّ صغيرٍ كثيرِ الأسطر مئاتِ الميغابايتات
    at += data.length
    if (filename === null) {
      const value = fromBytes(data)
      if (name.toUpperCase() === 'MAX_FILE_SIZE') formMax = Number.parseInt(value, 10) || 0
      registerVariable(fields, name, value)
      continue
    }
    // اسمٌ مختلّ الأقواس، أو بلوغ العدد الأقصى، يُسقط ملفَّه وكلَّ ملفٍّ بعده
    skipFiles ||= uploads >= maxFiles || !balanced(name)
    if (skipFiles) continue
    const field = name.replace(/\[[ \t\n\r\v\f]+/g, '[')
    // حقلُ ملفٍّ لم يُختر له شيء: UPLOAD_ERR_NO_FILE ⇐ FileBag تجعله null
    if (filename === '') {
      registerVariable(files, field, null)
      continue
    }
    uploads++
    const error =
      data.length > maxFile
        ? UPLOAD_ERR.INI_SIZE
        : formMax && data.length > 0 && data.length > formMax
          ? UPLOAD_ERR.FORM_SIZE
          : end < 0
            ? UPLOAD_ERR.PARTIAL
            : UPLOAD_ERR.OK
    registerVariable(
      files,
      field,
      new UploadedFile({
        name: filename,
        clientMime: heads.get('content-type')?.split(';')[0] ?? null,
        error,
        ...(error ? { path: '' } : { bytes: Buffer.from(data) }),
      })
    )
  }
  return { fields, files }
}
