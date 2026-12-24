/** C6 — ‎RealAttachment‎ و‎SafeAttachment::respond‎ لمرفقات الفواتير، فوق كشف C11 للنوع من البايتات (purchases/support/attachment.ts) */
import type { UploadedFile } from '../../core/validation/files.js'
import { UploadedFile as Uploaded } from '../../core/validation/files.js'
import { RuleObject, type Fail } from '../../core/validation/rule.js'
import { trans } from '../../core/validation/translator.js'
import type { Validator } from '../../core/validation/validator.js'
import { accepts, detect } from '../../purchases/support/attachment.js'
import { R, Storage } from './runtime.js'

export class RealAttachment extends RuleObject {
  readonly php = 'App\\Rules\\RealAttachment'
  validate(_: string, value: any, fail: Fail, v: Validator) {
    if (value instanceof Uploaded && !accepts(value as UploadedFile)) fail(trans(v.locale, 'محتوى الملفّ لا يطابق صيغته — ارفع صورةً أو PDF حقيقيًّا (JPG، PNG، PDF، WEBP، HEIC).'))
  }
}
export class SafeAttachment {
  static fqcn = 'App\\Support\\SafeAttachment'
  /** ما ليس صورةً مسطّحةً أو PDF يُنزَّل بنوعٍ بلا معنى ولا يُعرض. وكلُّ ما يردّه ‎detect‎ من القائمة يُعرض */
  static respond(disk: any, path: any, name: any) {
    const type = detect(Storage.disk(disk).get(path)!)
    return Storage.disk(disk).response(path, name, R.m(['Content-Type', type ?? 'application/octet-stream'], ['X-Content-Type-Options', 'nosniff']), type === null ? 'attachment' : 'inline')
  }
}
