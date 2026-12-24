/** C11 — SafeAttachment وRealAttachment: النوعُ من البايتات لا من الاسم؛ ولا يُعرض في اللوحة إلّا صورةٌ مسطَّحة أو PDF */
import type { UploadedFile } from '../../core/validation/files.js'
import { UploadedFile as Uploaded } from '../../core/validation/files.js'
import { sniffMime } from '../../core/validation/mime.js'
import type { PhpValue } from '../../core/validation/php.js'
import { RuleObject, type Fail, type Rules } from '../../core/validation/rule.js'
import type { RuleSet } from '../../core/validation/rule_set.js'
import { trans } from '../../core/validation/translator.js'
import type { Validator } from '../../core/validation/validator.js'
import { ASCII } from './ascii.js'
import { hidesPdf, svgPdf } from './text_type.js'

const HEAD = 8192
/** امتدادٌ → أنواعُ المحتوى التي تُقبل له */
const EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'heic']
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'image/heic', 'image/heif']
/** علاماتُ HEIC/HEIF في صندوق ftyp */
const BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1']

/** النوعُ من أوّل البايتات، أو null لما ليس من القائمة */
export function detect(file: Buffer): string | null {
  const head = file.subarray(0, HEAD)
  if (head.toString('latin1', 4, 8) === 'ftyp' && BRANDS.includes(head.toString('latin1', 8, 12))) return 'image/heic'
  const mime = sniffMime(head)
  if (mime === 'application/pdf' && hidesPdf(head)) return null
  if (mime === 'image/svg+xml' && svgPdf(head)) return 'application/pdf'
  return mime !== null && TYPES.includes(mime) ? mime : null
}
/** ‏PDF صارمٌ في الاتجاهين، والصورةُ بأيّ امتداد صورةٍ مسموح */
export function accepts(file: UploadedFile): boolean {
  const ext = file.clientExtension().toLowerCase()
  if (!EXTENSIONS.includes(ext) || !file.hasPath()) return false
  const type = detect(file.bytes())
  return type !== null && (ext === 'pdf') === (type === 'application/pdf')
}
class RealAttachment extends RuleObject {
  readonly php = 'App\\Rules\\RealAttachment'
  validate(_: string, value: PhpValue, fail: Fail, v: Validator) {
    if ((value as unknown) instanceof Uploaded && !accepts(value as unknown as UploadedFile)) fail(trans(v.locale, 'محتوى الملفّ لا يطابق صيغته — ارفع صورةً أو PDF حقيقيًّا (JPG، PNG، PDF، WEBP، HEIC).'))
  }
}
/** قواعدُ الموضع ومعها RealAttachment بعد ‎extensions‎ على حقل الملفّ */
export const real = (set: RuleSet, field: string): RuleSet => {
  const rules = set.rules as Record<string, unknown[]>
  return { ...set, rules: { ...rules, [field]: [...rules[field], new RealAttachment()] } as Rules }
}

/** ‎Str::ascii‎ */
export const ascii = (s: string): string => [...s].map((c) => (c < '\x80' ? c : (ASCII[c] ?? ''))).join('')
const quoted = (s: string) => (/^[a-z0-9!#$%&'*.^_`|~-]+$/i.test(s) ? s : `"${s.replace(/["\\]/g, '\\$&')}"`)
/** ‎HeaderUtils::makeDisposition‎ باسمٍ بديلٍ من ASCII كما يبنيه FilesystemAdapter */
export function disposition(kind: 'inline' | 'attachment', name: string): string {
  const plain = ascii(name).replaceAll('%', '')
  // بلا بديلٍ يُجرَّب الاسمُ نفسُه، وليس ASCII أو فيه %
  if (plain === '' && name !== '') throw new Error('The filename fallback must only contain ASCII characters.')
  if (/[/\\]/.test(name) || /[/\\]/.test(plain)) throw new Error('The filename and the fallback cannot contain the "/" and "\\" characters.')
  const encoded = encodeURIComponent(name).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
  return `${kind}; filename=${quoted(plain)}${plain === name ? '' : `; filename*=utf-8''${encoded}`}`
}
