/**
 * C1 — قواعد طلب المتجر الإلكترونيّ (App\Support\Store\WebCheckout::validated).
 *
 * مكتوبةٌ يدًا لأنّ أكثرها إعدادٌ يختاره التاجر: حالةُ كلّ حقل، وطرق التسليم والدفع، والأيّام المتاحة.
 * يقابلها c1/parity.mjs --generated بعيّناتٍ من تلك الإعدادات. وما بعد القواعد (`after`) في المتحكّم لا هنا.
 */
import { customerPhoneRefusal } from './custom_rules.js'
import { addDays, type Localised, type RuleSet } from './rule_set.js'
import { trans } from './translator.js'

type State = 'off' | 'optional' | 'required'
export type CheckoutParams = {
  today: string
  /** CheckoutFields::state لكلّ حقل */
  fields: Record<'date' | 'slot' | 'area' | 'address' | 'recipient', State>
  /** CheckoutFields::fulfilments */
  fulfilments: string[]
  /** CheckoutFields::maxDays */
  maxDays: number
  /** مفاتيح WebCheckout::payments */
  payments: string[]
  /** EnglishCheckout::on */
  english: boolean
  /** GiftOrders::on */
  gifts: boolean
  /** CardIdentity::on */
  cardIdentity: boolean
  /** NotesAndEdits::on */
  notes: boolean
  /** إعادةُ التحقّق عند تسوية دفعةٍ سبقت */
  settling: boolean
  /** هاتفُ الحمولة نصًّا، أو null: منه سببُ رفضه في الرسالة */
  phone: string | null
}
const NAME = "regex:/^[A-Za-z .'’\\-]+$/u"
const ADDRESS = "regex:/^[A-Za-z0-9 ,.'’\\-\\/#()]+$/u"
const NOTES = 'not_regex:/[^\\P{L}A-Za-z]|\\p{Arabic}/u'
const PHONE = ['string', 'max:32', 'regex:/^[0-9+()\\-\\s]{8,}$/']
const OCCASIONS =
  'in:"birthday","anniversary","graduation","wedding","newborn","congratulations","apology","thank_you","love","other"'

export function webCheckoutRules(p: CheckoutParams): RuleSet {
  const field = (name: keyof CheckoutParams['fields'], rules: string[]) =>
    p.fields[name] === 'off'
      ? null
      : [p.fields[name] === 'required' ? 'required' : 'nullable', ...rules]
  const shown = (name: 'area' | 'address', rules: string[]) =>
    p.fields[name] === 'off' ? null : ['nullable', ...rules]
  const english = (rules: string[] | null, pattern: string) =>
    rules && p.english ? [...rules, pattern] : rules
  const optional = (...rules: string[]) => ['nullable', ...rules]

  const rules: Record<string, string[] | null> = {
    name: english(['required', 'string', 'max:120'], NAME),
    phone: ['required', ...PHONE],
    fulfil: ['required', `in:${(p.settling ? ['pickup', 'delivery'] : p.fulfilments).join(',')}`],
    area: shown('area', ['string', 'max:120']),
    address: english(shown('address', ['string', 'max:500']), ADDRESS),
    date: p.settling
      ? optional('date')
      : field('date', [
          'date',
          'after_or_equal:today',
          `before_or_equal:${addDays(p.today, p.maxDays)}`,
        ]),
    slot: p.settling ? optional('string', 'max:60') : field('slot', ['string', 'max:60']),
    card: optional('string', 'max:500'),
    pay: ['required', `in:${p.payments.join(',') || '-'}`],
    pickup_branch: optional('integer', 'min:1'),
    recipient_name: english(
      field('recipient', ['string', 'max:120']) ?? (p.gifts ? optional('string', 'max:120') : null),
      NAME
    ),
    recipient_phone: field('recipient', PHONE) ?? (p.gifts ? optional(...PHONE) : null),
    agreed_total: optional('numeric', 'min:0'),
    gift_card: optional('boolean'),
    card_align: optional('in:right,center,left'),
    card_file: optional('string', 'max:64'),
    card_file_name: optional('string', 'max:160'),
  }
  if (p.gifts)
    Object.assign(rules, {
      is_gift: optional('boolean'),
      occasion: optional(OCCASIONS),
      occasion_text: optional('string', 'max:40'),
      hide_sender: optional('boolean'),
    })
  if (p.cardIdentity) rules.card_identity_ack = optional('string', 'max:64')
  if (p.notes) rules.notes = optional('string', 'max:1000', NOTES)

  const why =
    !p.settling && p.phone !== null ? customerPhoneRefusal(p.phone) : null
  const lines = (locale: string) => ({
    'name.required': trans(locale, 'اكتب اسمك.'),
    'phone.required': trans(locale, 'اكتب رقم هاتفك.'),
    'phone.regex': trans(locale, why ?? 'رقم الهاتف غير صحيح.'),
    'date.required': trans(locale, 'اختر موعد التسليم.'),
    'date.after_or_equal': trans(locale, 'الموعد لا يكون في الماضي.'),
    'pay.in': trans(locale, 'اختر وسيلة الدفع.'),
    'name.regex': trans(locale, 'اكتب الاسم بالإنجليزية فقط.'),
    'recipient_name.regex': trans(locale, 'اكتب اسم المستلم بالإنجليزية فقط.'),
    'address.regex': trans(locale, 'اكتب العنوان بالإنجليزية فقط.'),
    'notes.not_regex': trans(locale, 'يرجى كتابة الملاحظة باللغة الإنجليزية فقط.'),
    'notes.max': trans(locale, 'ملاحظات الطلب أطول من :max حرفًا.', { max: 1000 }),
  })
  const messages: Localised = { ar: lines('ar'), en: lines('en') }
  return {
    rules: Object.fromEntries(
      Object.entries(rules).filter((r): r is [string, string[]] => r[1] !== null)
    ),
    messages,
  }
}
