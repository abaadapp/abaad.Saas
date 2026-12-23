/** C1 — مجموعة قواعد موضعٍ مولَّدة (generated/): القواعد، والرسائل وأسماء الحقول باللغتين */
import type { Rules } from './rule.js'

export type Id = number | string
export type Localised = { ar: Record<string, any>; en: Record<string, any> }
export type RuleSet = { rules: Rules; messages?: Localised; attributes?: Localised }
export const both = (m: Record<string, any>): Localised => ({ ar: m, en: m })
/** اليوم ± أيّام، بصيغة Y-m-d */
export const addDays = (today: string, n: number) =>
  new Date(Date.parse(`${today}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10)
