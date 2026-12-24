/** C8 — App\Support\SafeAttachment::respond: نوعُ الملفّ المخزَّن من بايتاته لا من اسمه. الصورُ المسطّحة وPDF تُعرض، وما سواها تنزيلٌ بنوعٍ بلا معنى، وnosniff دائمًا */
import { sniffMime } from '../../core/validation/mime.js'
import { disposition } from '../../t11/gen/ascii.js'
import type { Raw } from '../gate.js'

const HEIF = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1']
/** كلُّ نوعٍ في القائمة يُعرض، إلّا نوعَي تتابع HEIC */
const INLINE = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'image/heic', 'image/heif']
function detect(head: Buffer): string | null {
  if (head.length >= 12 && head.toString('latin1', 4, 8) === 'ftyp' && HEIF.includes(head.toString('latin1', 8, 12))) return 'image/heic'
  const mime = sniffMime(head)
  return mime !== null && INLINE.includes(mime) ? mime : null
}
export function safeAttachment(bytes: Buffer, name: string): Raw {
  const type = detect(bytes.subarray(0, 8192))
  return {
    raw: bytes,
    type: type ?? 'application/octet-stream',
    stream: true,
    headers: { 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': disposition(name, type === null ? 'attachment' : 'inline') },
  }
}
