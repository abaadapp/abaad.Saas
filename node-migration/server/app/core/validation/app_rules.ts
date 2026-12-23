/** C1 — قواعد أبعاد نفسها: أصناف app/Rules، والإغلاقات المكتوبة في القواعد (كلّ إغلاقٍ ورد في الجرد) */
import {
  customerPhoneRefusal,
  platformEmail,
  printerAddress,
  safeLink,
  whatsappPhone,
} from './custom_rules.js'
import type { DbClient } from './database.js'
import { UploadedFile } from './files.js'
import { pregMatch } from './pcre.js'
import { fromJs, isArr, isObj, str, toInt, trim, type PhpValue } from './php.js'
import { RuleObject, type ClosureRule, type Fail } from './rule.js'
import type { Id } from './rule_set.js'
import type { Validator } from './validator.js'
import { trans } from './translator.js'

const db = (v: Validator): DbClient => {
  if (!v.opt.db) throw new Error('هذه القاعدة تحتاج opt.db')
  return v.opt.db
}
const one = async (v: Validator, sql: string, p: unknown[]) => {
  const { rows } = await db(v).query(sql, p)
  return rows[0] ?? null
}

export class SafeLink extends RuleObject {
  readonly php = 'App\\Rules\\SafeLink'
  validate(_: string, value: PhpValue, fail: Fail, v: Validator) {
    if (value === null || isArr(value) || isObj(value) || !safeLink(str(value)))
      fail(
        trans(
          v.locale,
          'الوجهةُ رابطٌ يبدأ بـ https، أو مسارٌ داخل متجرك يبدأ بشرطةٍ مائلة — مثل ‎/shop.'
        )
      )
  }
}
export class PrinterAddress extends RuleObject {
  readonly php = 'App\\Rules\\PrinterAddress'
  validate(_: string, value: PhpValue, fail: Fail, v: Validator) {
    if (typeof value !== 'string' || !printerAddress(value))
      fail(
        trans(
          v.locale,
          'عنوان الطابعة غير صالح — اكتب عنوانها على الشبكة المحلية وحده، مثل 192.168.1.50، والمنفذ في حقله.'
        )
      )
  }
}
export class PlatformEmailDomain extends RuleObject {
  readonly php = 'App\\Rules\\PlatformEmailDomain'
  validate(_: string, value: PhpValue, fail: Fail, v: Validator) {
    if (!platformEmail(typeof value === 'string' ? value : null))
      fail(trans(v.locale, 'بريد فريق المنصة يجب أن يكون على @:domain', { domain: 'abaadapp.om' }))
  }
}

/** Vat::enabled: الإعداد إن كُتب، وإلّا «مفعّلة» لمتجرٍ أُنشئ قبل أن يصير الغياب مطفأة */
async function vatEnabled(v: Validator, bid: Id): Promise<boolean> {
  const s = await one(
    v,
    `select value from settings where business_id = $1 and key = 'vat_enabled' limit 1`,
    [bid]
  )
  if (s && s.value !== null) return String(s.value) === '1'
  return (
    (await one(v, `select 1 from businesses where id = $1 and created_at < '2026-10-25 00:00:00'`, [
      bid,
    ])) !== null
  )
}
/** App\Support\Boutiques::refuseNewLink — صنفُ البوتيك لا يُربط بإضافةٍ ولا وصفةٍ إلّا لمتجرٍ فُتح له السجلّ */
export const refuseNewLink =
  (businessId: Id, kept: Id | null = null): ClosureRule =>
  async (_a, raw, fail, v) => {
    const value = fromJs(raw)
    if (value === null || value === '' || (kept !== null && String(toInt(value)) === String(kept)))
      return
    const p = await one(
      v,
      `select name, price, (select count(*) from product_variants where product_variants.product_id = products.id and product_variants.deleted_at is null) as variants from products where business_id = $1 and id = $2 and boutique_id is not null and deleted_at is null limit 1`,
      [businessId, toInt(value)]
    )
    if (!p) return
    const open = await one(
      v,
      'select 1 from businesses where id = $1 and boutiques_enabled = true and boutique_components_enabled = true',
      [businessId]
    )
    if (!open || (await vatEnabled(v, businessId)))
      fail(
        trans(
          v.locale,
          'هذا الصنف ملكُ بوتيك — ربطُه هنا لا يُنشئ للبوتيك مستحقًّا بعد. اختر صنفًا يملكه المتجر.'
        )
      )
    else if (Number(p.variants) > 0)
      fail(
        trans(v.locale, '«:name» له مقاسات — لا يدخل باقةً ولا إضافةً حتى يُحفظ سعرُ مقاسه.', {
          name: p.name,
        })
      )
    else if (Number(p.price) <= 0)
      fail(trans(v.locale, '«:name» بلا سعر — لا يُعرف مستحقُّه.', { name: p.name }))
  }
/** ProductController::boutiqueRule ⇐ BoutiqueHistory::newLinkRefusal — بوتيكٌ مؤرشَف لا تُربط به أصنافٌ جديدة */
export const archivedBoutique =
  (businessId: Id, keep: Id | null = null): ClosureRule =>
  async (_a, raw, fail, v) => {
    const value = fromJs(raw)
    if (value === null || value === '' || String(toInt(value)) === String(keep)) return
    const b = await one(
      v,
      'select name from boutiques where business_id = $1 and id = $2 and active = false limit 1',
      [businessId, toInt(value)]
    )
    if (b)
      fail(
        trans(
          v.locale,
          '«:name» موقوف — لا تُربط به أصنافٌ جديدة، وما رُبط به قبلُ يبقى. فعِّله من «تعديل» إن أردت ربطه.',
          { name: b.name }
        )
      )
  }
/** App\Support\Customers::phoneRule — القاعدة كلّها: الشكل، ثمّ ألّا يكون الرقم (مطبَّعًا) لعميلٍ آخر في المتجر ولو محذوفًا */
export const customerPhone =
  (businessId: Id, exceptId: Id | null = null): ClosureRule =>
  async (_a, raw, fail, v) => {
    const value = fromJs(raw)
    if (
      value === null ||
      (typeof value === 'string' && trim(value) === '') ||
      (isArr(value) && !value.size)
    )
      return
    const s = str(value)
    const old =
      exceptId === null
        ? null
        : await one(v, 'select phone from customers where business_id = $1 and id = $2 limit 1', [
            businessId,
            exceptId,
          ])
    if (exceptId === null || String(old?.phone ?? '') !== s) {
      const why = customerPhoneRefusal(s)
      if (why !== null) return fail(trans(v.locale, why))
    }
    const wanted = whatsappPhone(s)
    const { rows } = await db(v).query(
      `select id, name, phone, deleted_at from customers where business_id = $1 and phone is not null and phone <> ''${exceptId ? ' and id <> $2' : ''}`,
      exceptId ? [businessId, exceptId] : [businessId]
    )
    const clash = rows.find(
      (c) => c.phone === s || (wanted !== null && whatsappPhone(c.phone) === wanted)
    )
    if (!clash) return
    if (clash.deleted_at === null && clash.phone !== s)
      fail(
        trans(
          v.locale,
          'هذا رقم العميل «:name» مكتوبًا بشكلٍ آخر (:phone) — نقاط الولاء تتبع الرقم.',
          {
            name: clash.name,
            phone: clash.phone,
          }
        )
      )
    else if (clash.deleted_at !== null)
      fail(
        trans(v.locale, 'هذا الرقم مسجَّل لعميل محذوف: «:name» — استعِده من الإعدادات ← المحذوفات.', {
          name: clash.name,
        })
      )
    else fail(trans(v.locale, 'هذا الرقم مسجَّل لعميل آخر — نقاط الولاء تتبع الرقم.'))
  }
/** AutomationsController: وجهةُ زرّ الأتمتة */
export const automationButtonUrl: ClosureRule = (_a, raw, fail, v) => {
  const s = trim(str(fromJs(raw)))
  if (
    s !== '' &&
    !['{رابط_المتجر}', '{store_link}', '{رابط_المنتج}', '{product_link}'].includes(s) &&
    !pregMatch('~^https://[^\\s]+$~i', s)
  )
    fail(trans(v.locale, 'رابط الزر يبدأ بـ https:// أو يكون {رابط_المتجر} أو {رابط_المنتج}.'))
}
/** AutomationsController: سقفُ واتساب للصور (WhatsAppMedia::IMAGE_MAX_KB) */
export const automationImage: ClosureRule = (_a, value, fail, v) => {
  if (
    value instanceof UploadedFile &&
    (value.mimeType() ?? '').startsWith('image/') &&
    value.size() > 5120 * 1024
  )
    fail(trans(v.locale, 'الصورةُ أكبرُ من :n ميجابايت — وهو حدُّ واتساب للصور.', { n: 5 }))
}
