/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { refuseNewLink } from '../app_rules.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\CatalogQuickAddController@storeCategory#1 — app/Http/Controllers/Admin/CatalogQuickAddController.php:48
 * في المصدر: $bid */
export const storeCategory = (p: { bid: Id }): RuleSet => ({
  rules: {
    name: [
      'required',
      'string',
      'max:100',
      `unique:categories,name,NULL,id,business_id,"${p.bid}"`,
    ],
    name_en: ['nullable', 'string', 'max:100'],
  },
  messages: {
    ar: { 'name.unique': 'يوجد قسمٌ بهذا الاسم.' },
    en: { 'name.unique': 'A category with that name already exists.' },
  },
})

/** Admin\CatalogQuickAddController@updateCategory#1 — app/Http/Controllers/Admin/CatalogQuickAddController.php:88
 * في المصدر: $bid، $model->id */
export const updateCategory = (p: { bid: Id; id: Id }): RuleSet => ({
  rules: {
    name: [
      'required',
      'string',
      'max:100',
      `unique:categories,name,"${p.id}",id,business_id,"${p.bid}"`,
    ],
    name_en: ['nullable', 'string', 'max:100'],
  },
  messages: {
    ar: { 'name.unique': 'يوجد قسمٌ بهذا الاسم.' },
    en: { 'name.unique': 'A category with that name already exists.' },
  },
})

/** Admin\CatalogQuickAddController@categoryCard#1 — app/Http/Controllers/Admin/CatalogQuickAddController.php:158 */
export const categoryCard = (): RuleSet => ({
  rules: {
    card_hidden: ['required', 'boolean'],
  },
})

/** Admin\CatalogQuickAddController@categoryCardImage#1 — app/Http/Controllers/Admin/CatalogQuickAddController.php:182 */
export const categoryCardImage = (): RuleSet => ({
  rules: {
    image: ['required', 'image', 'max:4096'],
  },
  messages: {
    ar: {
      'image.image': 'الملفّ صورة — PNG أو JPG أو WEBP',
      'image.max': 'أقصى حجمٍ للصورة ٤ ميغابايت',
    },
    en: {
      'image.image': 'The file must be an image — PNG, JPG or WEBP',
      'image.max': 'An image may be at most 4 MB',
    },
  },
})

/** Admin\CatalogQuickAddController@orderCategories#1 — app/Http/Controllers/Admin/CatalogQuickAddController.php:225
 * في المصدر: $bid */
export const orderCategories = (p: { bid: Id }): RuleSet => ({
  rules: {
    'ids': ['required', 'array', 'min:1', 'max:500'],
    'ids.*': ['integer', 'distinct', `exists:categories,id,business_id,"${p.bid}"`],
  },
  messages: {
    ar: { 'ids.*.exists': 'في الترتيب فئةٌ ليست في متجرك — حدّث الصفحة.' },
    en: {
      'ids.*.exists': 'The order includes a category that is not in your shop — refresh the page.',
    },
  },
})

/** Admin\CatalogQuickAddController@storeAddon#1 — app/Http/Controllers/Admin/CatalogQuickAddController.php:267
 * في المصدر: self::noOwnership، self::addonRules، $bid، self::addonMessages */
export const storeAddon = (p: { bid: Id }): RuleSet => ({
  rules: {
    'product_id': ['prohibited'],
    'scope': ['nullable', 'in:"all","selected"'],
    'name': [
      'required',
      'string',
      'max:100',
      `unique:addons,name,NULL,id,business_id,"${p.bid}",product_id,"NULL"`,
    ],
    'name_en': ['nullable', 'string', 'max:100'],
    'price': ['required', 'numeric', 'min:0'],
    'active': ['nullable', 'boolean'],
    'pos_enabled': ['nullable', 'boolean'],
    'web_enabled': ['nullable', 'boolean'],
    'inventory_product_id': [
      'nullable',
      `exists:products,id,business_id,"${p.bid}",deleted_at,"NULL"`,
      refuseNewLink(p.bid, null),
    ],
    'inventory_quantity': ['nullable', 'numeric', 'gt:0', 'max:100000'],
    'product_ids': ['nullable', 'array', 'max:500'],
    'product_ids.*': [`exists:products,id,business_id,"${p.bid}",deleted_at,"NULL"`],
  },
  messages: {
    ar: {
      'name.unique': 'توجد إضافةٌ بهذا الاسم.',
      'inventory_quantity.gt': 'الكمية المستهلكة تكون أكبر من صفر.',
      'product_id.prohibited': 'لا تُنشأ إضافةٌ خاصّةٌ بمنتجٍ واحد — تُنشأ للمتجر ثمّ يُضيَّق مداها.',
      'scope.prohibited': 'هذه الإضافة خاصّةٌ بمنتجها ولا يُغيَّر مداها.',
      'product_ids.prohibited': 'هذه الإضافة خاصّةٌ بمنتجها ولا تُعرض مع غيره.',
    },
    en: {
      'name.unique': 'An add-on with that name already exists.',
      'inventory_quantity.gt': 'The consumed quantity must be greater than zero.',
      'product_id.prohibited':
        'An add-on private to a single product cannot be created — create it for the shop, then narrow its reach.',
      'scope.prohibited': 'This add-on is private to its product and its reach cannot be changed.',
      'product_ids.prohibited':
        'This add-on is private to its product and is not shown with any other.',
    },
  },
})

/** Admin\CatalogQuickAddController@addonsDisplay#1 — app/Http/Controllers/Admin/CatalogQuickAddController.php:312 */
export const addonsDisplay = (): RuleSet => ({
  rules: {
    layout: ['required', 'in:"bar","section"'],
  },
  attributes: {
    ar: { layout: 'طريقة عرض الإضافات' },
    en: { layout: 'Add-on display' },
  },
})

/** Admin\CatalogQuickAddController@updateAddon#1 — app/Http/Controllers/Admin/CatalogQuickAddController.php:335
 * في المصدر: self::ownershipStays، $owner، self::addonRules، $bid، $model->id، self::addonMessages */
export const updateAddon = (p: {
  context: 'shared' | 'owned'
  bid: Id
  id: Id
  linkedProductId: Id | null
  ownerProductId: Id
}): RuleSet => {
  switch (p.context) {
    case 'shared':
      return {
        rules: {
          'product_id': ['prohibited'],
          'scope': ['nullable', 'in:"all","selected"'],
          'name': [
            'required',
            'string',
            'max:100',
            `unique:addons,name,"${p.id}",id,business_id,"${p.bid}",product_id,"NULL"`,
          ],
          'name_en': ['nullable', 'string', 'max:100'],
          'price': ['required', 'numeric', 'min:0'],
          'active': ['nullable', 'boolean'],
          'pos_enabled': ['nullable', 'boolean'],
          'web_enabled': ['nullable', 'boolean'],
          'inventory_product_id': [
            'nullable',
            `exists:products,id,business_id,"${p.bid}",deleted_at,"NULL"`,
            refuseNewLink(p.bid, p.linkedProductId),
          ],
          'inventory_quantity': ['nullable', 'numeric', 'gt:0', 'max:100000'],
          'product_ids': ['nullable', 'array', 'max:500'],
          'product_ids.*': [`exists:products,id,business_id,"${p.bid}",deleted_at,"NULL"`],
        },
        messages: {
          ar: {
            'name.unique': 'توجد إضافةٌ بهذا الاسم.',
            'inventory_quantity.gt': 'الكمية المستهلكة تكون أكبر من صفر.',
            'product_id.prohibited': 'لا تُنشأ إضافةٌ خاصّةٌ بمنتجٍ واحد — تُنشأ للمتجر ثمّ يُضيَّق مداها.',
            'scope.prohibited': 'هذه الإضافة خاصّةٌ بمنتجها ولا يُغيَّر مداها.',
            'product_ids.prohibited': 'هذه الإضافة خاصّةٌ بمنتجها ولا تُعرض مع غيره.',
          },
          en: {
            'name.unique': 'An add-on with that name already exists.',
            'inventory_quantity.gt': 'The consumed quantity must be greater than zero.',
            'product_id.prohibited':
              'An add-on private to a single product cannot be created — create it for the shop, then narrow its reach.',
            'scope.prohibited':
              'This add-on is private to its product and its reach cannot be changed.',
            'product_ids.prohibited':
              'This add-on is private to its product and is not shown with any other.',
          },
        },
      }
    case 'owned':
      return {
        rules: {
          'product_id': ['prohibited'],
          'scope': ['prohibited'],
          'product_ids': ['prohibited'],
          'name': [
            'required',
            'string',
            'max:100',
            `unique:addons,name,"${p.id}",id,business_id,"${p.bid}",product_id,"${p.ownerProductId}"`,
          ],
          'name_en': ['nullable', 'string', 'max:100'],
          'price': ['required', 'numeric', 'min:0'],
          'active': ['nullable', 'boolean'],
          'pos_enabled': ['nullable', 'boolean'],
          'web_enabled': ['nullable', 'boolean'],
          'inventory_product_id': [
            'nullable',
            `exists:products,id,business_id,"${p.bid}",deleted_at,"NULL"`,
            refuseNewLink(p.bid, p.linkedProductId),
          ],
          'inventory_quantity': ['nullable', 'numeric', 'gt:0', 'max:100000'],
          'product_ids.*': [`exists:products,id,business_id,"${p.bid}",deleted_at,"NULL"`],
        },
        messages: {
          ar: {
            'name.unique': 'توجد إضافةٌ بهذا الاسم.',
            'inventory_quantity.gt': 'الكمية المستهلكة تكون أكبر من صفر.',
            'product_id.prohibited': 'لا تُنشأ إضافةٌ خاصّةٌ بمنتجٍ واحد — تُنشأ للمتجر ثمّ يُضيَّق مداها.',
            'scope.prohibited': 'هذه الإضافة خاصّةٌ بمنتجها ولا يُغيَّر مداها.',
            'product_ids.prohibited': 'هذه الإضافة خاصّةٌ بمنتجها ولا تُعرض مع غيره.',
          },
          en: {
            'name.unique': 'An add-on with that name already exists.',
            'inventory_quantity.gt': 'The consumed quantity must be greater than zero.',
            'product_id.prohibited':
              'An add-on private to a single product cannot be created — create it for the shop, then narrow its reach.',
            'scope.prohibited':
              'This add-on is private to its product and its reach cannot be changed.',
            'product_ids.prohibited':
              'This add-on is private to its product and is not shown with any other.',
          },
        },
      }
  }
}
