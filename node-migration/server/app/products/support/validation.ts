/** C14 — ما يُستعمل من محرّك C1 في هذا القسم */
export { archivedBoutique, refuseNewLink, UploadedFile, type LaravelRequest, type RuleSet } from '../../core/validation/index.js'
export { isArr as isArrLike } from '../../core/validation/php.js'
import type { RuleSet } from '../../core/validation/index.js'
/** قواعدُ حقلٍ في مجموعةٍ مولَّدة — ليُستبدل منها ما يتبدّل وقت التشغيل */
export const ruleOf = (set: RuleSet, field: string): unknown[] =>
  (set.rules as Record<string, unknown[]>)[field]
