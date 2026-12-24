/**
 * C1 — App\Rules\RealAttachment وApp\Support\SafeAttachment (‏#478): نوعُ المرفق من بايتاته يوافق امتدادَ اسمه. PDF صارمٌ في الاتجاهين، والصورةُ بأيّ امتداد صورةٍ مسموح.
 * الموضعُ الواحد للقاعدة ولكشف النوع: يستورده C6 وC11 بدل نسختيهما. وتمييزُ PDF داخل النصّ من HTML وJSON وCSV من عمل C11، وهو الآن في mime.ts.
 */
import { UploadedFile } from './files.js'
import { sniffMime } from './mime.js'
import type { PhpValue } from './php.js'
import { RuleObject, type Fail } from './rule.js'
import { trans } from './translator.js'
import type { Validator } from './validator.js'

const HEAD = 8192
const EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'heic']
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'image/heic', 'image/heif']
/** علاماتُ HEIC/HEIF في صندوق ftyp */
const BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1']

/** ‎SafeAttachment::detect‎: النوعُ من أوّل البايتات، أو null لما ليس من القائمة */
export function detect(file: Buffer): string | null {
  const head = file.subarray(0, HEAD)
  if (
    head.length >= 12 &&
    head.toString('latin1', 4, 8) === 'ftyp' &&
    BRANDS.includes(head.toString('latin1', 8, 12))
  )
    return 'image/heic'
  const mime = sniffMime(head)
  return mime !== null && TYPES.includes(mime) ? mime : null
}
/** ‎SafeAttachment::accepts‎ */
export function accepts(file: UploadedFile): boolean {
  const ext = file.clientExtension().toLowerCase()
  if (!EXTENSIONS.includes(ext) || !file.hasPath()) return false
  const type = detect(file.bytes())
  return type !== null && (ext === 'pdf') === (type === 'application/pdf')
}
export class RealAttachment extends RuleObject {
  readonly php = 'App\\Rules\\RealAttachment'
  validate(_: string, value: PhpValue, fail: Fail, v: Validator) {
    if ((value as unknown) instanceof UploadedFile && !accepts(value as unknown as UploadedFile))
      fail(
        trans(
          v.locale,
          'محتوى الملفّ لا يطابق صيغته — ارفع صورةً أو PDF حقيقيًّا (JPG، PNG، PDF، WEBP، HEIC).'
        )
      )
  }
}
