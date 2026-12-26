/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { Rule } from '../rule.js'
import { type RuleSet } from '../rule_set.js'

/** Admin\OrderDetailController@update#1 — app/Http/Controllers/Admin/OrderDetailController.php:343
 * في المصدر: FlowerOrder::rules، FlowerOrder::messages */
export const update = (p: { customOccasions: string[] }): RuleSet => ({
  rules: {
    fulfillment_type: ['sometimes', 'nullable', 'in:"pickup","delivery"'],
    recipient_name: ['sometimes', 'nullable', 'string', 'max:120'],
    recipient_phone: ['sometimes', 'nullable', 'string', 'max:32', 'regex:/^[0-9+()\\-\\s]{8,}$/'],
    scheduled_for: ['sometimes', 'nullable', 'date'],
    occasion_type: [
      'sometimes',
      'nullable',
      Rule.in([
        'birthday',
        'anniversary',
        'graduation',
        'wedding',
        'newborn',
        'congratulations',
        'apology',
        'thank_you',
        'love',
        'other',
        ...p.customOccasions,
      ]),
    ],
    card_message: ['sometimes', 'nullable', 'string', 'max:500'],
    sender_name: ['sometimes', 'nullable', 'string', 'max:120'],
    hide_sender: ['sometimes', 'boolean'],
    delivery_address: ['sometimes', 'nullable', 'string', 'max:500'],
    delivery_notes: ['sometimes', 'nullable', 'string', 'max:1000'],
    internal_notes: ['sometimes', 'nullable', 'string', 'max:1000'],
  },
  messages: {
    ar: {
      'recipient_phone.regex': 'رقم المستلِم غير صالح — أرقامٌ فقط، ثمانية فأكثر.',
      'scheduled_for.date': 'موعد التسليم غير صالح.',
    },
    en: {
      'recipient_phone.regex': 'Invalid recipient phone — digits only, eight or more.',
      'scheduled_for.date': 'Invalid delivery time.',
    },
  },
})

/** Admin\OrderDetailController@boutiquePieces#1 — app/Http/Controllers/Admin/OrderDetailController.php:415 */
export const boutiquePieces = (): RuleSet => ({
  rules: {
    'action': ['required', 'in:"returned","lost","damaged"'],
    'pieces': ['required', 'array', 'min:1'],
    'pieces.*': ['integer', 'min:0', 'max:1000'],
  },
})

/** Admin\OrderDetailController@boutiqueReturns#1 — app/Http/Controllers/Admin/OrderDetailController.php:444 */
export const boutiqueReturns = (): RuleSet => ({
  rules: {
    note: ['required', 'integer'],
    sellable: ['required', 'integer', 'min:0', 'max:1000'],
    damaged: ['required', 'integer', 'min:0', 'max:1000'],
  },
})

/** Admin\OrderDetailController@boutiqueChecks#1 — app/Http/Controllers/Admin/OrderDetailController.php:472 */
export const boutiqueChecks = (): RuleSet => ({
  rules: {
    check: ['required', 'integer'],
    remaining: ['required', 'integer', 'min:1', 'max:1000'],
    sellable: ['required', 'integer', 'min:0', 'max:1000'],
    damaged: ['required', 'integer', 'min:0', 'max:1000'],
    lost: ['required', 'integer', 'min:0', 'max:1000'],
  },
})

/** Admin\OrderDetailController@status#1 — app/Http/Controllers/Admin/OrderDetailController.php:515
 * في المصدر: OrderTransition::boutiqueAnswerRules */
export const status = (): RuleSet => ({
  rules: {
    'status': [
      'required',
      'string',
      'in:"جديد","مؤكّد","قيد التجهيز","جاهز","خرج للتوصيل","تم التسليم","تم الاستلام","تعذّر التوصيل","مكتمل","ملغي"',
    ],
    'pieces': ['nullable', 'array'],
    'pieces.*.returned': ['nullable', 'integer', 'min:0', 'max:1000'],
    'pieces.*.lost': ['nullable', 'integer', 'min:0', 'max:1000'],
    'pieces.*.damaged': ['nullable', 'integer', 'min:0', 'max:1000'],
    'lines': ['nullable', 'array'],
    'lines.*.sellable': ['nullable', 'integer', 'min:0', 'max:1000'],
    'lines.*.damaged': ['nullable', 'integer', 'min:0', 'max:1000'],
    'lines.*.lost': ['nullable', 'integer', 'min:0', 'max:1000'],
  },
})
