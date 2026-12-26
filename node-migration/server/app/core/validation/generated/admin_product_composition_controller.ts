/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */
import { refuseNewLink } from '../app_rules.js'
import { DbRule } from '../rule.js'
import { type Id, type RuleSet } from '../rule_set.js'

/** Admin\ProductCompositionController@storeVariant#1 — app/Http/Controllers/Admin/ProductCompositionController.php:46
 * في المصدر: $bid */
export const storeVariant = (p: { bid: Id }): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:100'],
    name_en: ['nullable', 'string', 'max:100'],
    price: ['required', 'numeric', 'min:0'],
    sku: [
      'nullable',
      'string',
      'max:100',
      `unique:product_variants,sku,NULL,id,business_id,"${p.bid}",deleted_at,"NULL"`,
    ],
    barcode: [
      'nullable',
      'string',
      'max:100',
      `unique:product_variants,barcode,NULL,id,business_id,"${p.bid}",deleted_at,"NULL"`,
    ],
    active: ['nullable', 'boolean'],
    sort_order: ['nullable', 'integer'],
  },
})

/** Admin\ProductCompositionController@updateVariant#1 — app/Http/Controllers/Admin/ProductCompositionController.php:76
 * في المصدر: $bid، $variant->id */
export const updateVariant = (p: { bid: Id; id: Id }): RuleSet => ({
  rules: {
    name: ['required', 'string', 'max:100'],
    name_en: ['nullable', 'string', 'max:100'],
    price: ['required', 'numeric', 'min:0'],
    sku: [
      'nullable',
      'string',
      'max:100',
      `unique:product_variants,sku,"${p.id}",id,business_id,"${p.bid}",deleted_at,"NULL"`,
    ],
    barcode: [
      'nullable',
      'string',
      'max:100',
      `unique:product_variants,barcode,"${p.id}",id,business_id,"${p.bid}",deleted_at,"NULL"`,
    ],
    active: ['nullable', 'boolean'],
    sort_order: ['nullable', 'integer'],
  },
})

/** Admin\ProductCompositionController@storeRecipeItem#1 — app/Http/Controllers/Admin/ProductCompositionController.php:113
 * في المصدر: $bid، Boutiques::refuseNewLink، RecipeItem::where، $product->id، $request->input */
export const storeRecipeItem = (p: {
  bid: Id
  existingComponentId: Id | null
  id: Id
}): RuleSet => ({
  rules: {
    component_product_id: [
      'required',
      `exists:products,id,business_id,"${p.bid}",deleted_at,"NULL"`,
      refuseNewLink(p.bid, p.existingComponentId),
    ],
    variant_id: [
      'nullable',
      `exists:product_variants,id,business_id,"${p.bid}",product_id,"${p.id}",deleted_at,"NULL"`,
    ],
    quantity: ['required', 'numeric', 'gt:0'],
    wastage_percent: ['nullable', 'numeric', 'min:0', 'max:100'],
  },
})

/** Admin\ProductCompositionController@updateRecipeItem#1 — app/Http/Controllers/Admin/ProductCompositionController.php:173 */
export const updateRecipeItem = (): RuleSet => ({
  rules: {
    quantity: ['required', 'numeric', 'gt:0'],
    wastage_percent: ['nullable', 'numeric', 'min:0', 'max:100'],
  },
})

/** Admin\ProductCompositionController@syncAddons#1 — app/Http/Controllers/Admin/ProductCompositionController.php:204
 * في المصدر: $bid، $product->id */
export const syncAddons = (p: { bid: Id; id: Id }): RuleSet => ({
  rules: {
    'addon_ids': ['present', 'array'],
    'addon_ids.*': [
      DbRule.raw(`exists:addons,id,business_id,"${p.bid}"`, [
        [
          { t: 'null', c: 'product_id', b: 'and' },
          { t: 'basic', c: 'product_id', o: '=', v: p.id, b: 'or' },
        ],
      ]),
    ],
  },
})
