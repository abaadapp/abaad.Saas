/**
 * مساعدٌ واحد لنصوص رفض التحقّق كما يكتبها Laravel (الرسالة بلغة الطلب وباسم الحقل المترجَم)،
 * لمن يتحقّق بيده من مُدخَلٍ سبق تطبيعه (المصروف، البيع، المرتجع، المخزون) فلا يردّ اسمَ القاعدة العاري (`numeric`, `required`…).
 * يمرّ على محرّك C1 نفسه (Validator + المجموعات المولَّدة)، فلا نصَّ مكرَّرًا في ملفٍّ منقول.
 */
import { Validator, ValidationException } from '../core/validation/index.js'
import type { RuleSet } from '../core/validation/rule_set.js'
import { db } from '../t4/env.js'

/** null إن نجح التحقّق؛ وإلّا {حقل: [رسائل]} بلغة locale. data: المُدخَل بعد التطبيع الذي يسبق التحقّق في Laravel */
export async function validationResult(set: RuleSet, data: Record<string, any>, locale: string): Promise<{ errors: Record<string, string[]>; message: string } | null> {
  const l = locale === 'en' ? 'en' : 'ar'
  const v = new Validator(data, set.rules, set.messages?.[l] ?? {}, set.attributes?.[l] ?? {}, { locale: l, db: db as any })
  try {
    await v.validate()
    return null
  } catch (e) {
    if (e instanceof ValidationException) return { errors: e.errors, message: e.message }
    throw e
  }
}

/** null إن نجح التحقّق؛ وإلّا {حقل: [رسائل]} */
export async function validationMessages(set: RuleSet, data: Record<string, any>, locale: string): Promise<Record<string, string[]> | null> {
  return (await validationResult(set, data, locale))?.errors ?? null
}

/**
 * لمن يكتشف الرفضَ بفحصٍ يدويّ يردّ أسماء القواعد: يُعاد نصُّ Laravel الحقيقيّ للمُدخَل نفسه من محرّك C1.
 * إن لم يرفضه المحرّك (فحصٌ يدويّ أضيق/أوسع) بقيت أسماءُ الفحص اليدويّ — ولا يُخفى الفرق.
 */
export async function realMessages(set: RuleSet, data: Record<string, any>, locale: string, hand: Record<string, string[]>): Promise<{ errors: Record<string, string[]>; message: string | null }> {
  const real = await validationResult(set, data, locale)
  return real ?? { errors: hand, message: null }
}
