/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { type Id, type RuleSet } from '../rule_set.js'

/** SuperAdmin\AddonController@plans#1 — app/Http/Controllers/SuperAdmin/AddonController.php:105 */
export const plans = (): RuleSet => ({
  rules: {
    'plans': ['present', 'array'],
    'plans.*': ['nullable', 'in:"eligible","included"'],
  },
})

/** SuperAdmin\AddonController@approve#1 — app/Http/Controllers/SuperAdmin/AddonController.php:138 */
export const approve = (): RuleSet => ({
  rules: {
    unit_price: ['nullable', 'numeric', 'min:0', 'max:100000'],
    note: ['nullable', 'string', 'max:500'],
  },
})

/** SuperAdmin\AddonController@order#1 — app/Http/Controllers/SuperAdmin/AddonController.php:157 */
export const order = (): RuleSet => ({
  rules: {
    addon_id: ['required', 'integer', 'exists:subscription_addons,id'],
    cycle: ['required', 'in:"monthly","semiannual","yearly"'],
    quantity: ['nullable', 'integer', 'min:1', 'max:50'],
    unit_price: ['nullable', 'numeric', 'min:0', 'max:100000'],
    note: ['nullable', 'string', 'max:500'],
  },
})

/** SuperAdmin\AddonController@orderMany#1 — app/Http/Controllers/SuperAdmin/AddonController.php:181 */
export const orderMany = (): RuleSet => ({
  rules: {
    'items': ['required', 'array', 'min:1', 'max:20'],
    'items.*.addon_id': ['required', 'integer', 'distinct', 'exists:subscription_addons,id'],
    'items.*.cycle': ['required', 'in:"monthly","semiannual","yearly"'],
    'items.*.quantity': ['nullable', 'integer', 'min:1', 'max:50'],
    'items.*.unit_price': ['nullable', 'numeric', 'min:0', 'max:100000'],
    'items.*.note': ['nullable', 'string', 'max:500'],
  },
})

/** SuperAdmin\AddonController@cancelOrder#1 — app/Http/Controllers/SuperAdmin/AddonController.php:202 */
export const cancelOrder = (): RuleSet => ({
  rules: {
    note: ['nullable', 'string', 'max:500'],
  },
})

/** SuperAdmin\AddonController@grant#1 — app/Http/Controllers/SuperAdmin/AddonController.php:209 */
export const grant = (): RuleSet => ({
  rules: {
    addon_id: ['required', 'integer', 'exists:subscription_addons,id'],
    quantity: ['nullable', 'integer', 'min:1', 'max:50'],
    ends_at: ['required', 'date'],
    reason: ['required', 'string', 'min:5', 'max:255'],
  },
})

/** SuperAdmin\AddonController@renews#1 — app/Http/Controllers/SuperAdmin/AddonController.php:234 */
export const renews = (): RuleSet => ({
  rules: {
    renews: ['required', 'boolean'],
  },
})

/** SuperAdmin\AddonController@end#1 — app/Http/Controllers/SuperAdmin/AddonController.php:241 */
export const end = (): RuleSet => ({
  rules: {
    reason: ['required', 'string', 'min:5', 'max:255'],
  },
})

/** SuperAdmin\AddonController@launch#1 — app/Http/Controllers/SuperAdmin/AddonController.php:254 */
export const launch = (): RuleSet => ({
  rules: {
    enabled: ['required', 'boolean'],
    acknowledged: ['exclude_unless:enabled,1,true', 'accepted'],
  },
  messages: {
    ar: { 'acknowledged.accepted': 'أكّد أنك قرأت أثر التفعيل قبل تفعيل نظام الإضافات.' },
    en: {
      'acknowledged.accepted':
        'Confirm that you have read what activation does before turning on the add-on system.',
    },
  },
})

/** SuperAdmin\AddonController@planPrice#1 — app/Http/Controllers/SuperAdmin/AddonController.php:268 */
export const planPrice = (): RuleSet => ({
  rules: {
    monthly: ['required', 'numeric', 'min:0.001', 'max:100000'],
    yearly: ['required', 'numeric', 'min:0.001', 'max:1000000'],
  },
})

/** SuperAdmin\AddonController@validated#1 — app/Http/Controllers/SuperAdmin/AddonController.php:318
 * في المصدر: $addon */
export const validated = (p: { context: 'create' | 'update'; id: Id }): RuleSet => {
  switch (p.context) {
    case 'create':
      return {
        rules: {
          name: ['required', 'string', 'max:100'],
          name_en: ['nullable', 'string', 'max:100'],
          description: ['nullable', 'string', 'max:500'],
          description_en: ['nullable', 'string', 'max:500'],
          capability: [
            'nullable',
            'in:"pos","website","marketing_tools","loyalty","whatsapp","gift_orders","whatsapp_own_number","branches","whatsapp_business_app","whatsapp_api","instagram"',
            'unique:subscription_addons,capability,NULL,id',
          ],
          pricing: ['required', 'in:"paid","free","quote"'],
          unit: ['required', 'in:"store","branch","usage"'],
          monthly_price: [
            'nullable',
            'required_if:pricing,paid',
            'numeric',
            'min:0.001',
            'max:100000',
          ],
          yearly_price: [
            'nullable',
            'required_if:pricing,paid',
            'numeric',
            'min:0.001',
            'max:1000000',
          ],
          for_sale: ['nullable', 'boolean'],
          for_new_merchants: ['required', 'boolean'],
          sort: ['nullable', 'integer', 'min:0', 'max:10000'],
        },
        attributes: {
          ar: {
            name: 'الاسم',
            capability: 'ما تفتحه',
            monthly_price: 'السعر الشهري',
            yearly_price: 'السعر السنوي',
          },
          en: {
            name: 'Name',
            capability: 'What it opens',
            monthly_price: 'Monthly price',
            yearly_price: 'Yearly price',
          },
        },
      }
    case 'update':
      return {
        rules: {
          name: ['required', 'string', 'max:100'],
          name_en: ['nullable', 'string', 'max:100'],
          description: ['nullable', 'string', 'max:500'],
          description_en: ['nullable', 'string', 'max:500'],
          capability: [
            'nullable',
            'in:"pos","website","marketing_tools","loyalty","whatsapp","gift_orders","whatsapp_own_number","branches","whatsapp_business_app","whatsapp_api","instagram"',
            `unique:subscription_addons,capability,"${p.id}",id`,
          ],
          pricing: ['required', 'in:"paid","free","quote"'],
          unit: ['required', 'in:"store","branch","usage"'],
          monthly_price: [
            'nullable',
            'required_if:pricing,paid',
            'numeric',
            'min:0.001',
            'max:100000',
          ],
          yearly_price: [
            'nullable',
            'required_if:pricing,paid',
            'numeric',
            'min:0.001',
            'max:1000000',
          ],
          for_sale: ['required', 'boolean'],
          for_new_merchants: ['required', 'boolean'],
          sort: ['nullable', 'integer', 'min:0', 'max:10000'],
        },
        attributes: {
          ar: {
            name: 'الاسم',
            capability: 'ما تفتحه',
            monthly_price: 'السعر الشهري',
            yearly_price: 'السعر السنوي',
          },
          en: {
            name: 'Name',
            capability: 'What it opens',
            monthly_price: 'Monthly price',
            yearly_price: 'Yearly price',
          },
        },
      }
  }
}
