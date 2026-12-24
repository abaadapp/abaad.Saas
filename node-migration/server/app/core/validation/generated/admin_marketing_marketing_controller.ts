/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { SafeLink } from '../app_rules.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\Marketing\MarketingController@saveWebsite#1 — app/Http/Controllers/Admin/Marketing/MarketingController.php:85 */
export const saveWebsite = (): RuleSet => ({
  rules: {
    site_on: ['sometimes', 'boolean'],
    site_domain: [
      'nullable',
      'string',
      'max:255',
      'regex:/^[a-zA-Z0-9][a-zA-Z0-9\\-\\.]*\\.[a-zA-Z]{2,}$/',
    ],
  },
  messages: {
    ar: { 'site_domain.regex': 'اكتب النطاق وحده بلا https:// ولا مسار — مثل: mystore.om' },
    en: {
      'site_domain.regex': 'Enter the domain alone, without https:// or a path — e.g. mystore.om',
    },
  },
})

/** Admin\Marketing\MarketingController@saveDomainPath#1 — app/Http/Controllers/Admin/Marketing/MarketingController.php:138 */
export const saveDomainPath = (): RuleSet => ({
  rules: {
    site_path: ['required', 'in:"sub","own","new"'],
  },
})

/** Admin\Marketing\MarketingController@publishProducts#1 — app/Http/Controllers/Admin/Marketing/MarketingController.php:163 */
export const publishProducts = (): RuleSet => ({
  rules: {
    'ids': ['nullable', 'array'],
    'ids.*': ['integer'],
    'published': ['required', 'boolean'],
    'all': ['nullable', 'boolean'],
  },
})

/** Admin\Marketing\MarketingController@saveStore#1 — app/Http/Controllers/Admin/Marketing/MarketingController.php:227
 * في المصدر: $business->id، $state */
export const saveStore = (p: { bid: Id }): RuleSet => ({
  rules: {
    site_slug: ['nullable', 'string', 'max:63'],
    store_on: ['sometimes', 'boolean'],
    store_theme: ['sometimes', 'in:"rose","sand","olive","night","sea"'],
    store_headline: ['nullable', 'string', 'max:80'],
    store_about: ['nullable', 'string', 'max:400'],
    store_about_en: ['nullable', 'string', 'max:400'],
    store_show_prices: ['sometimes', 'boolean'],
    store_allow_orders: ['sometimes', 'boolean'],
    store_order_schedule_on: ['sometimes', 'boolean'],
    store_order_schedule: ['nullable', 'string', 'max:20000'],
    store_closed_message_on: ['sometimes', 'boolean'],
    store_closed_message: ['nullable', 'string', 'max:600'],
    store_closed_message_en: ['nullable', 'string', 'max:600'],
    store_terms_on: ['sometimes', 'boolean'],
    store_terms: ['nullable', 'string', 'max:20000'],
    store_terms_en: ['nullable', 'string', 'max:20000'],
    store_delivery_schedule_on: ['sometimes', 'boolean'],
    store_delivery_schedule: ['nullable', 'string', 'max:20000'],
    store_delivery_unavailable: ['nullable', 'string', 'max:300'],
    store_delivery_unavailable_en: ['nullable', 'string', 'max:300'],
    store_whatsapp: ['nullable', 'string', 'max:30'],
    store_instagram: ['nullable', 'string', 'max:100'],
    store_pay_cod: ['sometimes', 'boolean'],
    store_pay_transfer: ['sometimes', 'boolean'],
    store_branch_id: [
      'nullable',
      'integer',
      `exists:branches,id,business_id,"${p.bid}",deleted_at,"NULL"`,
    ],
    store_pickup_branch_choice: ['sometimes', 'boolean'],
    store_paid_receipt: ['sometimes', 'boolean'],
    store_thanks_title: ['nullable', 'string', 'max:120'],
    store_thanks_title_en: ['nullable', 'string', 'max:120'],
    store_thanks_message: ['nullable', 'string', 'max:300'],
    store_thanks_message_en: ['nullable', 'string', 'max:300'],
    store_thanks_receipt: ['nullable', 'string', 'max:40'],
    store_thanks_receipt_en: ['nullable', 'string', 'max:40'],
    store_thanks_continue: ['nullable', 'string', 'max:40'],
    store_thanks_continue_en: ['nullable', 'string', 'max:40'],
    store_bank: ['nullable', 'string', 'max:400'],
    store_delivery_fee: ['nullable', 'numeric', 'min:0', 'max:1000'],
    store_free_delivery_over: ['nullable', 'numeric', 'min:0', 'max:100000'],
    store_delivery_areas: ['nullable', 'string', 'max:1000'],
    store_delivery_slots: ['nullable', 'string', 'max:400'],
    store_hours: ['nullable', 'string', 'max:120'],
    store_hours_en: ['nullable', 'string', 'max:120'],
    store_delivery_note: ['nullable', 'string', 'max:200'],
    store_delivery_note_en: ['nullable', 'string', 'max:200'],
    store_image_note: ['nullable', 'string', 'max:200'],
    store_image_note_en: ['nullable', 'string', 'max:300'],
    store_delivery_area_note: ['nullable', 'string', 'max:300'],
    store_delivery_area_note_en: ['nullable', 'string', 'max:300'],
    store_gift_card: ['sometimes', 'boolean'],
    store_gift_card_price: ['nullable', 'numeric', 'min:0', 'max:1000'],
    store_field_area: ['nullable', 'in:off,optional,required'],
    store_field_address: ['nullable', 'in:off,optional,required'],
    store_field_date: ['nullable', 'in:off,optional,required'],
    store_field_slot: ['nullable', 'in:off,optional,required'],
    store_field_recipient: ['nullable', 'in:off,optional,required'],
    store_field_promo: ['nullable', 'in:off,optional,required'],
    store_fulfil: ['nullable', 'string', 'max:40'],
    store_max_days: ['nullable', 'integer', 'min:0', 'max:365'],
    store_hero_image: ['nullable', 'string', 'max:2048', new SafeLink()],
    store_hero_title: ['nullable', 'string', 'max:80'],
    store_hero_title_en: ['nullable', 'string', 'max:80'],
    store_hero_sub: ['nullable', 'string', 'max:200'],
    store_hero_sub_en: ['nullable', 'string', 'max:200'],
    store_featured: ['nullable', 'string', 'max:200'],
    store_new_arrivals_mode: ['nullable', 'string', 'max:10'],
    store_new_arrivals: ['nullable', 'string', 'max:200'],
    store_shelf_order: ['nullable', 'string', 'max:200000'],
    store_sections: ['nullable', 'string', 'max:200'],
    store_block_on: ['sometimes', 'boolean'],
    store_block_title: ['nullable', 'string', 'max:120'],
    store_block_text: ['nullable', 'string', 'max:1000'],
    store_block_image: ['nullable', 'string', 'max:2048', new SafeLink()],
    store_block_cta: ['nullable', 'string', 'max:40'],
    store_block_title_en: ['nullable', 'string', 'max:120'],
    store_block_text_en: ['nullable', 'string', 'max:1000'],
    store_block_cta_en: ['nullable', 'string', 'max:40'],
    store_picks_title: ['nullable', 'string', 'max:80'],
    store_picks_title_en: ['nullable', 'string', 'max:80'],
    store_block_href: ['nullable', 'string', 'max:2048', new SafeLink()],
    store_banner_image: ['nullable', 'string', 'max:2048', new SafeLink()],
    store_tagline: ['nullable', 'string', 'max:60'],
    store_tagline_en: ['nullable', 'string', 'max:60'],
    store_announcement_ar: ['nullable', 'string', 'max:140'],
    store_announcement_en: ['nullable', 'string', 'max:140'],
    store_announcement_align: ['nullable', 'in:"left","center","right"'],
    store_shop_nav_categories: ['nullable', 'string', 'max:200'],
    store_collections: ['nullable', 'string', 'max:60000'],
    store_visual_bar: ['nullable', 'string', 'max:30000'],
    store_shop_row: ['nullable', 'string', 'max:2000'],
    store_menu: ['nullable', 'string', 'max:8000'],
    store_custom_pages: ['nullable', 'string', 'max:300000'],
    store_footer: ['nullable', 'string', 'max:8000'],
    store_catalog_fit: ['nullable', 'in:"contain","cover"'],
    store_hero_image_fit: ['nullable', 'in:"contain","cover"'],
    store_banner_image_fit: ['nullable', 'in:"contain","cover"'],
    store_block_image_fit: ['nullable', 'in:"contain","cover"'],
    store_pages: ['nullable', 'string', 'max:120'],
    store_about_image: ['nullable', 'string', 'max:2048', new SafeLink()],
    store_seo_title: ['nullable', 'string', 'max:70'],
    store_seo_desc: ['nullable', 'string', 'max:170'],
    store_seo_title_en: ['nullable', 'string', 'max:70'],
    store_seo_desc_en: ['nullable', 'string', 'max:170'],
    store_seo_index: ['sometimes', 'boolean'],
  },
})

/** Admin\Marketing\MarketingController@uploadStoreImage#1 — app/Http/Controllers/Admin/Marketing/MarketingController.php:968
 * في المصدر: $max، $mb */
export const uploadStoreImage = (p: {
  maxKb: number | string
  maxMb: number | string
}): RuleSet => ({
  rules: {
    image: ['required', 'file', `max:${p.maxKb}`],
  },
  messages: {
    ar: {
      'image.required': 'اختر صورة لترفعها.',
      'image.uploaded': `تعذّر رفع الصورة — أقصى حجمٍ ${p.maxMb} ميغابايت.`,
      'image.file': `تعذّر رفع الصورة — أقصى حجمٍ ${p.maxMb} ميغابايت.`,
      'image.max': `أقصى حجمٍ للصورة ${p.maxMb} ميغابايت.`,
    },
    en: {
      'image.required': 'Choose an image to upload.',
      'image.uploaded': `The image could not be uploaded — the largest size allowed is ${p.maxMb} MB.`,
      'image.file': `The image could not be uploaded — the largest size allowed is ${p.maxMb} MB.`,
      'image.max': `The largest image allowed is ${p.maxMb} MB.`,
    },
  },
})

/** Admin\Marketing\MarketingController@saveSeo#1 — app/Http/Controllers/Admin/Marketing/MarketingController.php:999 */
export const saveSeo = (): RuleSet => ({
  rules: {
    ga_measurement_id: ['nullable', 'string', 'max:60'],
  },
})

/** Admin\Marketing\MarketingController@saveLoyalty#1 — app/Http/Controllers/Admin/Marketing/MarketingController.php:1121
 * في المصدر: $maxRate، $byPercent، $points، $request->input، Loyalty::cashbackPercent */
export const saveLoyalty = (p: {
  context: 'percent' | 'fixed'
  cashbackPercent: number | string
  earnRate: string
  maxRate: number | string
  points: number | string
  pointsValue: string
}): RuleSet => {
  switch (p.context) {
    case 'percent':
      return {
        rules: {
          loyalty_enabled: ['nullable', 'boolean'],
          loyalty_earn_rate: ['required', 'numeric', 'min:0', 'max:99.9'],
          loyalty_redeem_enabled: ['sometimes', 'boolean'],
          loyalty_redeem_mode: ['sometimes', 'required', 'in:fixed,percent'],
          loyalty_redeem_points: ['sometimes', 'required', 'integer', 'min:1', 'max:1000000'],
          loyalty_redeem_value: ['sometimes', 'required', 'numeric', 'gt:0', 'max:100000'],
          loyalty_redeem_percent: ['sometimes', 'required', 'numeric', 'gt:0', 'max:100'],
          loyalty_redeem_min_invoice: ['sometimes', 'required', 'numeric', 'min:0', 'max:10000000'],
          loyalty_redeem_max_pct: ['nullable', 'numeric', 'min:0', 'max:100'],
          loyalty_redeem_max_amount: ['nullable', 'numeric', 'gt:0', 'max:10000000'],
          loyalty_redeem_min: ['required', 'integer', 'min:0'],
        },
        messages: {
          ar: { 'loyalty_earn_rate.max': 'أقصى ما يُمنح 99.9 نقطة لكل وحدة شراء.' },
          en: {
            'loyalty_earn_rate.max': 'The most that can be awarded is 99.9 points per unit spent.',
          },
        },
      }
    case 'fixed':
      return {
        rules: {
          loyalty_enabled: ['nullable', 'boolean'],
          loyalty_earn_rate: ['required', 'numeric', 'min:0', `max:${p.maxRate}`],
          loyalty_redeem_enabled: ['sometimes', 'boolean'],
          loyalty_redeem_mode: ['sometimes', 'required', 'in:fixed,percent'],
          loyalty_redeem_points: ['sometimes', 'required', 'integer', 'min:1', 'max:1000000'],
          loyalty_redeem_value: ['sometimes', 'required', 'numeric', 'gt:0', 'max:100000'],
          loyalty_redeem_percent: ['sometimes', 'required', 'numeric', 'gt:0', 'max:100'],
          loyalty_redeem_min_invoice: ['sometimes', 'required', 'numeric', 'min:0', 'max:10000000'],
          loyalty_redeem_max_pct: ['nullable', 'numeric', 'min:0', 'max:100'],
          loyalty_redeem_max_amount: ['nullable', 'numeric', 'gt:0', 'max:10000000'],
          loyalty_redeem_min: ['required', 'integer', 'min:0'],
        },
        messages: {
          ar: {
            'loyalty_earn_rate.max': `كلّ ${p.points} نقطة تساوي ${p.pointsValue} عند الاستبدال، فمنحُ ${p.earnRate} نقطةً لكل وحدةٍ يعيد للزبون ${p.cashbackPercent}٪ من فاتورته.`,
          },
          en: {
            'loyalty_earn_rate.max': `Every ${p.points} points redeem for ${p.pointsValue}, so awarding ${p.earnRate} points per unit gives the customer back ${p.cashbackPercent}% of their bill.`,
          },
        },
      }
  }
}

/** Admin\Marketing\MarketingController@saveWhatsapp#1 — app/Http/Controllers/Admin/Marketing/MarketingController.php:1245 */
export const saveWhatsapp = (): RuleSet => ({
  rules: {
    wa_on_received: ['nullable', 'boolean'],
    wa_on_order: ['nullable', 'boolean'],
    wa_on_ready: ['nullable', 'boolean'],
    wa_on_out_for_delivery: ['nullable', 'boolean'],
    wa_on_delivered: ['nullable', 'boolean'],
    wa_on_invoice_due_soon: ['nullable', 'boolean'],
    wa_on_invoice_overdue: ['nullable', 'boolean'],
    wa_on_invoice_paid: ['nullable', 'boolean'],
  },
})
