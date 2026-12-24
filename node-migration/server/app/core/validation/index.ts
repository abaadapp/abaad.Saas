/** C1 — واجهة محرّك التحقّق (docs/VALIDATION-HOWTO.md) */
export {
  Validator,
  ValidationException,
  MessageBag,
  type Messages,
  type Options,
} from './validator.js'
export { Rule, RuleObject, type ClosureRule, type RuleSpec, type Rules } from './rule.js'
export { Password } from './password.js'
export {
  SafeLink,
  PrinterAddress,
  PlatformEmailDomain,
  refuseNewLink,
  archivedBoutique,
  customerPhone,
  automationButtonUrl,
  automationImage,
} from './app_rules.js'
export { RealAttachment, accepts, detect } from './attachment.js'
export { LaravelRequest, handle, expectsJson, flashInvalid, type LaravelOptions } from './http.js'
export { UploadedFile } from './files.js'
export { PhpArray, fromJs, toJs } from './php.js'
export { trans } from './translator.js'
export type { RuleSet } from './rule_set.js'
