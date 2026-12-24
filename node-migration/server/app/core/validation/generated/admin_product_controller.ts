/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { refuseNewLink, archivedBoutique } from '../app_rules.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\ProductController@store#1 — app/Http/Controllers/Admin/ProductController.php:271
 * في المصدر: $this->categoryRule، $this->boutiqueRule، $limits، ProductCompositionController::draftRules، ProductCompositionController::draftMessages */
export const store = (p: { bid: Id; maxKb: number | string; maxMb: number | string }): RuleSet => ({
  rules: {
    'name': ['required', 'string', 'max:255'],
    'name_en': ['nullable', 'string', 'max:255'],
    'description': ['nullable', 'string'],
    'description_en': ['nullable', 'string'],
    'description_pos_enabled': ['nullable', 'boolean'],
    'description_web_enabled': ['nullable', 'boolean'],
    'website_sold_out': ['nullable', 'boolean'],
    'category_id': ['nullable', 'integer', `exists:categories,id,business_id,"${p.bid}"`],
    'boutique_id': [
      'nullable',
      'integer',
      `exists:boutiques,id,business_id,"${p.bid}"`,
      archivedBoutique(p.bid, null),
    ],
    'sku': [
      'nullable',
      'string',
      'max:100',
      `unique:products,sku,NULL,id,business_id,"${p.bid}",deleted_at,"NULL"`,
    ],
    'barcode': [
      'nullable',
      'string',
      'max:100',
      `unique:products,barcode,NULL,id,business_id,"${p.bid}",deleted_at,"NULL"`,
    ],
    'price': ['required', 'numeric', 'min:0'],
    'cost': ['nullable', 'numeric', 'min:0'],
    'quantity': ['nullable', 'integer', 'min:0'],
    'alert_qty': ['nullable', 'integer', 'min:0'],
    'tracks_stock': ['nullable', 'boolean'],
    'tax': ['nullable', 'numeric', 'min:0', 'max:100'],
    'discount': ['nullable', 'numeric', 'min:0', 'max:100'],
    'image': ['nullable', 'image', `max:${p.maxKb}`],
    'images': ['nullable', 'array'],
    'images.*': ['image', `max:${p.maxKb}`],
    'composition': ['nullable', 'array'],
    'composition.variants': ['nullable', 'array', 'max:50'],
    'composition.variants.*.name': ['required', 'string', 'max:100'],
    'composition.variants.*.name_en': ['nullable', 'string', 'max:100'],
    'composition.variants.*.sku': ['nullable', 'string', 'max:100'],
    'composition.variants.*.price': ['required', 'numeric', 'min:0'],
    'composition.recipe': ['nullable', 'array', 'max:200'],
    'composition.recipe.*.component_product_id': [
      'required',
      `exists:products,id,business_id,"${p.bid}",deleted_at,"NULL"`,
      refuseNewLink(p.bid, null),
    ],
    'composition.recipe.*.quantity': ['required', 'numeric', 'gt:0'],
    'composition.recipe.*.wastage_percent': ['nullable', 'numeric', 'min:0', 'max:100'],
    'composition.recipe.*.variant_index': ['nullable', 'integer', 'min:0'],
    'composition.addon_ids': ['nullable', 'array'],
    'composition.addon_ids.*': [`exists:addons,id,business_id,"${p.bid}",product_id,"NULL"`],
    'composition.new_addons': ['nullable', 'array', 'max:50'],
    'composition.new_addons.*.name': ['required', 'string', 'max:100'],
    'composition.new_addons.*.name_en': ['nullable', 'string', 'max:100'],
    'composition.new_addons.*.price': ['required', 'numeric', 'min:0'],
    'composition.new_addons.*.private': ['boolean', 'declined'],
    'composition.new_addons.*.inventory_product_id': [
      'nullable',
      `exists:products,id,business_id,"${p.bid}",deleted_at,"NULL"`,
      refuseNewLink(p.bid, null),
    ],
    'composition.new_addons.*.inventory_quantity': ['nullable', 'numeric', 'gt:0', 'max:100000'],
  },
  messages: {
    ar: {
      'category_id.exists': 'قسم غير معروف',
      'image.image': 'الملفّ ليس صورة.',
      'images.*.image': 'الملفّ ليس صورة.',
      'image.max': `حجم الصورة يتجاوز ${p.maxMb} ميغابايت.`,
      'images.*.max': `حجم الصورة يتجاوز ${p.maxMb} ميغابايت.`,
      'composition.variants.*.name.required': 'اكتب اسم المقاس.',
      'composition.variants.*.price.required': 'اكتب سعر المقاس.',
      'composition.variants.*.price.numeric': 'سعر المقاس رقمٌ.',
      'composition.recipe.*.component_product_id.required': 'اختر المكوّن.',
      'composition.recipe.*.component_product_id.exists': 'المكوّن غير موجود في هذا المتجر.',
      'composition.recipe.*.quantity.required': 'اكتب كمية المكوّن.',
      'composition.recipe.*.quantity.gt': 'كمية المكوّن تكون أكبر من صفر.',
      'composition.recipe.*.quantity.numeric': 'كمية المكوّن رقمٌ.',
      'composition.new_addons.*.name.required': 'اكتب اسم الإضافة.',
      'composition.new_addons.*.price.required': 'اكتب سعر الإضافة.',
      'composition.new_addons.*.price.numeric': 'سعر الإضافة رقمٌ.',
      'composition.new_addons.*.inventory_quantity.gt': 'الكمية المستهلكة تكون أكبر من صفر.',
      'composition.new_addons.*.private.declined':
        'لا تُنشأ إضافةٌ خاصّةٌ بمنتجٍ واحد — تُنشأ للمتجر ثمّ يُضيَّق مداها.',
    },
    en: {
      'category_id.exists': 'Unknown category',
      'image.image': 'The file is not an image.',
      'images.*.image': 'The file is not an image.',
      'image.max': `The image is larger than ${p.maxMb} MB.`,
      'images.*.max': `The image is larger than ${p.maxMb} MB.`,
      'composition.variants.*.name.required': 'Enter the size name.',
      'composition.variants.*.price.required': 'Enter the size price.',
      'composition.variants.*.price.numeric': 'The size price must be a number.',
      'composition.recipe.*.component_product_id.required': 'Choose the component.',
      'composition.recipe.*.component_product_id.exists':
        'That component does not exist in this shop.',
      'composition.recipe.*.quantity.required': 'Enter the component quantity.',
      'composition.recipe.*.quantity.gt': 'The component quantity must be greater than zero.',
      'composition.recipe.*.quantity.numeric': 'The component quantity must be a number.',
      'composition.new_addons.*.name.required': 'Enter the add-on name.',
      'composition.new_addons.*.price.required': 'Enter the add-on price.',
      'composition.new_addons.*.price.numeric': 'The add-on price must be a number.',
      'composition.new_addons.*.inventory_quantity.gt':
        'The consumed quantity must be greater than zero.',
      'composition.new_addons.*.private.declined':
        'An add-on private to a single product cannot be created — create it for the shop, then narrow its reach.',
    },
  },
})

/** Admin\ProductController@update#1 — app/Http/Controllers/Admin/ProductController.php:491
 * في المصدر: $this->categoryRule، $this->boutiqueRule، $product->boutique_id، $product->id */
export const update = (p: { bid: Id; currentBoutiqueId: Id | null; id: Id }): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:255'],
    name_en: ['nullable', 'string', 'max:255'],
    description: ['nullable', 'string'],
    description_en: ['nullable', 'string'],
    description_pos_enabled: ['nullable', 'boolean'],
    description_web_enabled: ['nullable', 'boolean'],
    website_sold_out: ['nullable', 'boolean'],
    category_id: ['nullable', 'integer', `exists:categories,id,business_id,"${p.bid}"`],
    boutique_id: [
      'nullable',
      'integer',
      `exists:boutiques,id,business_id,"${p.bid}"`,
      archivedBoutique(p.bid, p.currentBoutiqueId),
    ],
    sku: [
      'nullable',
      'string',
      'max:100',
      `unique:products,sku,"${p.id}",id,business_id,"${p.bid}",deleted_at,"NULL"`,
    ],
    barcode: [
      'nullable',
      'string',
      'max:100',
      `unique:products,barcode,"${p.id}",id,business_id,"${p.bid}",deleted_at,"NULL"`,
    ],
    price: ['required', 'numeric', 'min:0'],
    cost: ['nullable', 'numeric', 'min:0'],
    quantity: ['nullable', 'integer', 'min:0'],
    alert_qty: ['nullable', 'integer', 'min:0'],
    tracks_stock: ['nullable', 'boolean'],
    tax: ['nullable', 'numeric', 'min:0', 'max:100'],
    discount: ['nullable', 'numeric', 'min:0', 'max:100'],
  },
  messages: {
    ar: { 'category_id.exists': 'قسم غير معروف' },
    en: { 'category_id.exists': 'Unknown category' },
  },
})

/** Admin\ProductController@quickUpdate#1 — app/Http/Controllers/Admin/ProductController.php:741 */
export const quickUpdate = (): RuleSet => ({
  rules: {
    price: ['nullable', 'numeric', 'min:0'],
    quantity: ['nullable', 'integer', 'min:0'],
  },
})

/** Admin\ProductController@bulk#1 — app/Http/Controllers/Admin/ProductController.php:797
 * في المصدر: $this->categoryRule، $this->boutiqueRule */
export const bulk = (p: { bid: Id }): RuleSet => ({
  rules: {
    'action': ['required', 'in:activate,deactivate,category,price,delete'],
    'ids': ['required', 'array', 'min:1'],
    'ids.*': ['integer'],
    'category_id': ['nullable', 'integer', `exists:categories,id,business_id,"${p.bid}"`],
    'boutique_id': [
      'nullable',
      'integer',
      `exists:boutiques,id,business_id,"${p.bid}"`,
      archivedBoutique(p.bid, null),
    ],
    'percent': ['nullable', 'numeric', 'min:-90', 'max:900'],
  },
  messages: {
    ar: { 'category_id.exists': 'قسم غير معروف' },
    en: { 'category_id.exists': 'Unknown category' },
  },
})

/** Admin\ProductController@websiteStatus#1 — app/Http/Controllers/Admin/ProductController.php:966 */
export const websiteStatus = (): RuleSet => ({
  rules: {
    status: ['required', 'in:"available","sold_out","hidden"'],
  },
})
