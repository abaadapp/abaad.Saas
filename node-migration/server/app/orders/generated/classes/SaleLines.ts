// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { AddonStock } from './AddonStock.js'
import { Product } from '../../../invoices/generated/classes/Product.js'
import { CustomArrangement } from './CustomArrangement.js'
import { Recipe } from '../../../invoices/generated/classes/Recipe.js'
import { ProductAddons } from './ProductAddons.js'
import { Addon } from '../../../invoices/generated/classes/Addon.js'
import { StockLedger } from '../../../invoices/generated/classes/StockLedger.js'
import { ProductVariant } from '../../../invoices/generated/classes/ProductVariant.js'
import { RecipeItem } from '../../../invoices/generated/classes/RecipeItem.js'
import { BoutiqueDues } from './BoutiqueDues.js'
import { R, F, ValidationException } from '../../render/runtime.js'
import { SaleLines as Base } from '../../../invoices/generated/classes/SaleLines.js'
import { extend } from '../../render/extend.js'

export const SaleLines: any = extend(
  Base,
  class extends (Base as any) {
    static addonRow($a: any): any {
      return R.m(
        ['addon_id', R.prop(R.at($a, 'addon'), 'id')],
        ['name', R.prop(R.at($a, 'addon'), 'name')],
        ['name_en', R.prop(R.at($a, 'addon'), 'name_en')],
        ['unit_price', R.at($a, 'price')],
        ['quantity', R.at($a, 'qty')],
        ['total', R.at($a, 'total')],
        ['cost', R.at($a, 'cost')],
        ['inventory_product_id', R.at($a, 'inventory_product_id') ?? null],
        [
          'inventory_quantity',
          R.t(R.at($a, 'inventory_product_id') ?? null) ? R.at($a, 'each') : null,
        ]
      )
    }

    async freeAddons($requested: any, $addons: any, $idx: any, $channel: any = null): Promise<any> {
      let $chosen: any, $r: any, $id: any, $addon: any, $qty: any, $price: any, $each: any
      $idx = R.int($idx)
      if ($channel != null) $channel = R.s($channel)
      $chosen = R.l()
      L9: for (const [, v9] of R.each($requested)) {
        $r = v9
        $id = R.int(R.at($r, 'addon_id') ?? R.at($r, 'id') ?? 0)
        $addon = R.t($id) ? R.call($addons, 'firstWhere', ['id', $id]) : null
        if (
          !R.t($addon) ||
          !R.t(ProductAddons.sells($addon, $channel)) ||
          !R.same(R.call($addon, 'scopeName', []), Addon.SCOPE_ALL)
        ) {
          R.raise(
            ValidationException.withMessages(
              R.m(['' + 'items.' + R.s($idx) + '.addons', F.__('إضافة غير متاحة مع هذا الصنف.')])
            )
          )
        }
        $qty = F.max(1, R.int(R.at($r, 'qty') ?? 1))
        $price = F.round(R.num(R.prop($addon, 'price')), 3)
        $each = AddonStock.each($addon)
        $chosen = R.put(
          $chosen,
          [R.NEXT],
          R.m(
            ['addon', $addon],
            ['qty', $qty],
            ['price', $price],
            ['total', F.round(R.num($price) * R.num($qty), 3)],
            [
              'inventory_product_id',
              R.t(R.prop($addon, 'inventory_product_id'))
                ? R.int(R.prop($addon, 'inventory_product_id'))
                : null,
            ],
            ['each', $each],
            [
              'cost',
              R.t(R.prop($addon, 'inventory_product_id'))
                ? F.round(
                    R.num(
                      R.prop(
                        await Product.query().find(R.prop($addon, 'inventory_product_id')),
                        'cost'
                      ) ?? 0
                    ) * R.num($each),
                    3
                  )
                : null,
            ]
          )
        )
      }
      return $chosen
    }

    async lockShelves($lines: any, $channel: any = null): Promise<any> {
      if ($channel != null) $channel = R.s($channel)
      await StockLedger.lockShelves(await this.bid(), await this.shelvesOf($lines))
      return await this.recost($lines, $channel)
    }

    async pickAddons(
      $product: any,
      $requested: any,
      $addons: any,
      $addonMap: any,
      $channel: any = null
    ): Promise<any> {
      let $chosen: any, $r: any, $id: any, $addon: any, $qty: any, $price: any, $each: any
      if ($channel != null) $channel = R.s($channel)
      $chosen = R.l()
      L10: for (const [, v10] of R.each($requested)) {
        $r = v10
        $id = R.int(R.at($r, 'addon_id') ?? R.at($r, 'id') ?? 0)
        $addon = R.t($id) ? R.call($addons, 'firstWhere', ['id', $id]) : null
        if (
          !R.t($addon) ||
          !R.t(await ProductAddons.allows($product, $addon, $addonMap, $addons, $channel))
        ) {
          return R.l(R.l(), F.__('إضافة غير متاحة مع هذا الصنف.'))
        }
        $qty = F.max(1, R.int(R.at($r, 'qty') ?? 1))
        $price = F.round(R.num(R.prop($addon, 'price')), 3)
        $each = AddonStock.each($addon)
        $chosen = R.put(
          $chosen,
          [R.NEXT],
          R.m(
            ['addon', $addon],
            ['qty', $qty],
            ['price', $price],
            ['total', F.round(R.num($price) * R.num($qty), 3)],
            [
              'inventory_product_id',
              R.t(R.prop($addon, 'inventory_product_id'))
                ? R.int(R.prop($addon, 'inventory_product_id'))
                : null,
            ],
            ['each', $each],
            [
              'cost',
              R.t(R.prop($addon, 'inventory_product_id'))
                ? F.round(
                    R.num(
                      R.prop(
                        await Product.query().find(R.prop($addon, 'inventory_product_id')),
                        'cost'
                      ) ?? 0
                    ) * R.num($each),
                    3
                  )
                : null,
            ]
          )
        )
      }
      return R.l(R.cp($chosen), null)
    }

    async priceItems($items: any, $channel: any = null): Promise<any> {
      let $bid: any,
        $products: any,
        $addons: any,
        $variants: any,
        $recipes: any,
        $addonMap: any,
        $componentCosts: any,
        $lines: any,
        $errors: any,
        $idx: any,
        $i: any,
        $qty: any,
        $custom: any,
        $template: any,
        $components: any,
        $materialCost: any,
        $fields: any,
        $last: any,
        $product: any,
        $choices: any,
        $variant: any,
        $preloaded: any,
        $hasRecipe: any,
        $cost: any,
        _t1: any,
        $chosen: any,
        $addonError: any,
        $price: any,
        $addon: any,
        $standaloneCost: any
      if ($channel != null) $channel = R.s($channel)
      $bid = await this.bid()
      $products = R.call(
        await R.call(
          R.call(Product.query().where('business_id', $bid), 'whereIn', [
            'id',
            R.call(
              R.call(
                R.call(await R.call(F.collect($items), 'pluck', ['id']), 'filter', []),
                'unique',
                []
              ),
              'all',
              []
            ),
          ]),
          'get',
          []
        ),
        'keyBy',
        ['id']
      )
      $addons = await R.call(Addon.query().where('business_id', $bid), 'get', [])
      $variants = R.call(
        await R.call(
          R.call(ProductVariant.query().where('business_id', $bid), 'whereIn', [
            'product_id',
            R.call($products, 'keys', []),
          ]),
          'get',
          []
        ),
        'keyBy',
        ['id']
      )
      $recipes = R.call(
        await R.call(
          R.call(
            R.call(
              R.call(RecipeItem.query().where('business_id', $bid), 'whereIn', [
                'product_id',
                R.call($products, 'keys', []),
              ]),
              'orderBy',
              ['sort_order']
            ),
            'orderBy',
            ['id']
          ),
          'get',
          []
        ),
        'groupBy',
        ['product_id']
      )
      $addonMap = await ProductAddons.map($bid)
      $componentCosts = R.call(
        R.call(
          await R.call(
            R.call(Product.query().where('business_id', $bid), 'whereIn', [
              'id',
              R.call(
                await R.call(R.call($recipes, 'flatten', []), 'pluck', ['component_product_id']),
                'unique',
                []
              ),
            ]),
            'pluck',
            ['cost', 'id']
          ),
          'map',
          [($c: any): any => R.num($c)]
        ),
        'all',
        []
      )
      $lines = R.l()
      $errors = R.l()
      L11: for (const [k11, v11] of R.each($items)) {
        $idx = k11
        $i = v11
        $qty = F.max(1, R.int(R.at($i, 'qty')))
        if (!!R.t(R.at($i, 'custom'))) {
          $custom = R.at($i, 'custom')
          if (!R.t(await CustomArrangement.enabled($bid))) {
            $errors = R.put(
              $errors,
              ['' + 'items.' + R.s($idx) + '.custom'],
              R.cp(F.__('الطلبات المخصصة غير مفعّلة في هذا المتجر.'))
            )
            continue L11
          }
          $template = await CustomArrangement.template(
            $bid,
            R.at($custom, 'template_id') ?? 0,
            '' + 'items.' + R.s($idx) + '.custom.template_id'
          )
          if (!R.t(R.call($template, 'allowsMode', [R.at($custom, 'mode') ?? null]))) {
            $errors = R.put(
              $errors,
              ['' + 'items.' + R.s($idx) + '.custom.mode'],
              R.cp(F.__('طريقة التسعير غير مسموحة في هذا القالب.'))
            )
            continue L11
          }
          if (!R.t(R.prop($template, 'allow_components')) && !!R.t(R.at($custom, 'components'))) {
            $errors = R.put(
              $errors,
              ['' + 'items.' + R.s($idx) + '.custom.components'],
              R.cp(F.__('هذا القالب لا يقبل موادّ — أعد بناء الطلب.'))
            )
            continue L11
          }
          $components = await CustomArrangement.components(
            $bid,
            R.at($custom, 'components') ?? R.l(),
            '' + 'items.' + R.s($idx) + '.custom.components',
            $template
          )
          $materialCost = CustomArrangement.materialCost($components)
          $fields = await CustomArrangement.fieldValues(
            $template,
            R.at($custom, 'fields') ?? R.l(),
            '' + 'items.' + R.s($idx) + '.custom.fields'
          )
          $lines = R.put(
            $lines,
            [R.NEXT],
            R.m(
              ['product', null],
              ['variant', null],
              [
                'name',
                F.filled(R.prop($template, 'name')) ? R.s(R.prop($template, 'name')) : 'طلب مخصص',
              ],
              ['price', F.round(R.num(R.at($custom, 'price')), 3)],
              ['list_price', F.round(R.num(R.at($custom, 'price')), 3)],
              ['cost', $materialCost],
              ['has_recipe', false],
              ['recipe', F.collect()],
              ['qty', $qty],
              ['note', R.at($i, 'note') ?? null],
              [
                'addons',
                R.t(R.prop($template, 'allow_addons'))
                  ? await this.freeAddons(R.at($i, 'addons') ?? R.l(), $addons, $idx, $channel)
                  : R.l(),
              ],
              ['addons_total', 0],
              ['custom', $custom],
              ['template', $template],
              ['fields', $fields],
              ['components', $components]
            )
          )
          $last = F.array_key_last(R.cp($lines))
          if (R.same(R.at($custom, 'mode'), CustomArrangement.MODE_VALUE)) {
            $lines = R.put(
              $lines,
              [$last, 'addons_total'],
              R.cp(
                F.round(
                  await R.call(F.collect(R.at(R.at($lines, $last), 'addons')), 'sum', ['total']),
                  3
                )
              )
            )
          }
          continue L11
        }
        if (!!R.t(R.at($i, 'id'))) {
          $product = await R.call($products, 'get', [R.int(R.at($i, 'id'))])
          if (!R.t($product)) {
            $errors = R.put(
              $errors,
              ['' + 'items.' + R.s($idx) + '.id'],
              R.cp(F.__('صنف غير موجود في هذا المتجر.'))
            )
            continue L11
          }
          if (!R.same($channel, SaleLines.SETTLING) && !R.t(R.prop($product, 'active'))) {
            $errors = R.put(
              $errors,
              ['' + 'items.' + R.s($idx) + '.id'],
              R.cp(F.__('«:name» موقوف عن البيع.', R.m(['name', R.prop($product, 'name')])))
            )
            continue L11
          }
          if (R.same($channel, SaleLines.POS) && !R.t(R.call($product, 'sellsAtPos', []))) {
            $errors = R.put(
              $errors,
              ['' + 'items.' + R.s($idx) + '.id'],
              R.cp(
                F.__(
                  '«:name» غير متاح للبيع في نقطة البيع.',
                  R.m(['name', R.prop($product, 'name')])
                )
              )
            )
            continue L11
          }
          $choices = R.t(R.call($product, 'relationLoaded', ['variants']))
            ? await R.prop($product, 'variants')
            : R.call($variants, 'where', ['product_id', R.prop($product, 'id')])
          $variant = null
          if (!!R.t(R.at($i, 'variant_id'))) {
            $variant = await R.call($variants, 'get', [R.int(R.at($i, 'variant_id'))])
            if (
              !R.t($variant) ||
              !R.same(R.int(R.prop($variant, 'product_id')), R.int(R.prop($product, 'id')))
            ) {
              $errors = R.put(
                $errors,
                ['' + 'items.' + R.s($idx) + '.variant_id'],
                R.cp(F.__('مقاس غير موجود لهذا الصنف.'))
              )
              continue L11
            }
            if (!R.same($channel, SaleLines.SETTLING) && !R.t(R.prop($variant, 'active'))) {
              $errors = R.put(
                $errors,
                ['' + 'items.' + R.s($idx) + '.variant_id'],
                R.cp(F.__('هذا المقاس غير متاح للبيع.'))
              )
              continue L11
            }
          } else if (R.t(R.call(R.call($choices, 'where', ['active', true]), 'isNotEmpty', []))) {
            $errors = R.put(
              $errors,
              ['' + 'items.' + R.s($idx) + '.variant_id'],
              R.cp(F.__('اختر مقاس :name.', R.m(['name', R.prop($product, 'name')])))
            )
            continue L11
          }
          $preloaded = (await R.call($recipes, 'get', [R.prop($product, 'id')])) ?? F.collect()
          $hasRecipe = await Recipe.has($product, $variant, $preloaded)
          $cost = R.t($hasRecipe)
            ? await Recipe.unitCost($product, $variant, $preloaded, $componentCosts)
            : R.num(R.prop($product, 'cost'))
          ;((_t1 = await this.pickAddons(
            $product,
            R.at($i, 'addons') ?? R.l(),
            $addons,
            $addonMap,
            $channel
          )),
            ($chosen = R.at(_t1, 0)),
            ($addonError = R.at(_t1, 1)),
            _t1)
          if (R.t($addonError)) {
            $errors = R.put($errors, ['' + 'items.' + R.s($idx) + '.addons'], R.cp($addonError))
            continue L11
          }
          $price = R.t($variant)
            ? F.round(R.num(R.prop($variant, 'price')), 3)
            : R.call($product, 'sellingPrice', [])
          $lines = R.put(
            $lines,
            [R.NEXT],
            R.m(
              ['product', $product],
              ['variant', $variant],
              ['name', R.prop($product, 'name')],
              ['price', $price],
              [
                'list_price',
                R.t($variant) ? R.num(R.prop($variant, 'price')) : R.num(R.prop($product, 'price')),
              ],
              ['cost', $cost],
              ['has_recipe', $hasRecipe],
              ['recipe', $preloaded],
              ['qty', $qty],
              ['note', R.at($i, 'note') ?? null],
              ['addons', $chosen],
              ['addons_total', F.round(await R.call(F.collect($chosen), 'sum', ['total']), 3)],
              ['season_id', R.at($i, 'season_id') ?? null]
            )
          )
          continue L11
        }
        $addon = !!R.t(R.at($i, 'addon_id'))
          ? R.call($addons, 'firstWhere', ['id', R.int(R.at($i, 'addon_id'))])
          : await R.call($addons, 'first', [
              (
                ($i: any): any =>
                ($a: any): any =>
                  R.same(R.prop($a, 'name'), R.at($i, 'name') ?? null) ||
                  R.same(R.prop($a, 'name_en'), R.at($i, 'name') ?? null)
              )($i),
            ])
        if (!R.t($addon) || !R.t(ProductAddons.sells($addon, $channel))) {
          $errors = R.put(
            $errors,
            ['' + 'items.' + R.s($idx) + '.name'],
            R.cp(F.__('صنف غير متاح للبيع.'))
          )
          continue L11
        }
        $standaloneCost = R.t(R.prop($addon, 'inventory_product_id'))
          ? F.round(
              R.num(
                R.prop(
                  await Product.query().find(R.prop($addon, 'inventory_product_id')),
                  'cost'
                ) ?? 0
              ) * R.num(AddonStock.each($addon)),
              3
            )
          : 0
        $lines = R.put(
          $lines,
          [R.NEXT],
          R.m(
            ['product', null],
            ['variant', null],
            ['name', R.prop($addon, 'name')],
            ['price', R.num(R.prop($addon, 'price'))],
            ['list_price', R.num(R.prop($addon, 'price'))],
            ['cost', $standaloneCost],
            ['has_recipe', false],
            ['recipe', F.collect()],
            ['qty', $qty],
            ['note', R.at($i, 'note') ?? null],
            ['addons', R.l()],
            ['addons_total', 0],
            ['standalone_addon', $addon]
          )
        )
      }
      if (R.t($errors)) {
        R.raise(ValidationException.withMessages(R.cp($errors)))
      }
      return await BoutiqueDues.price($bid, R.cp($lines), $channel, this.pinnedBoutiquePrices)
    }

    async recost($lines: any, $channel: any = null): Promise<any> {
      let $ids: any,
        $l: any,
        $p: any,
        $r: any,
        $a: any,
        $c: any,
        $costs: any,
        $i: any,
        $owned: any,
        $shop: any,
        $standalone: any,
        $k: any,
        $unit: any
      $lines = R.cp($lines)
      if ($channel != null) $channel = R.s($channel)
      $ids = R.l()
      L12: for (const [, v12] of R.each($lines)) {
        $l = v12
        if (R.t(($p = R.at($l, 'product') ?? null))) {
          $ids = R.put($ids, [R.NEXT], R.int(R.prop($p, 'id')))
          if (R.t(R.at($l, 'has_recipe') ?? false)) {
            L13: for (const [, v13] of R.each(
              await Recipe.forLine($p, R.at($l, 'variant') ?? null, R.at($l, 'recipe'))
            )) {
              $r = v13
              $ids = R.put($ids, [R.NEXT], R.int(R.prop($r, 'component_product_id')))
            }
          }
        }
        if (R.t(R.prop(R.at($l, 'standalone_addon') ?? null, 'inventory_product_id'))) {
          $ids = R.put(
            $ids,
            [R.NEXT],
            R.int(R.prop(R.at($l, 'standalone_addon'), 'inventory_product_id'))
          )
        }
        L14: for (const [, v14] of R.each(R.at($l, 'addons') ?? R.l())) {
          $a = v14
          if (!!R.t(R.at($a, 'inventory_product_id'))) {
            $ids = R.put($ids, [R.NEXT], R.int(R.at($a, 'inventory_product_id')))
          }
        }
        L15: for (const [, v15] of R.each(R.at($l, 'components') ?? R.l())) {
          $c = v15
          $ids = R.put($ids, [R.NEXT], R.int(R.prop(R.at($c, 'product'), 'id')))
        }
      }
      $ids = R.cp(F.array_values(await F.array_unique(R.cp($ids))))
      if (!R.t($ids)) {
        return $lines
      }
      $costs = R.call(
        R.call(
          await R.call(
            await R.call(Product.query().where('business_id', await this.bid()), 'whereIn', [
              'id',
              R.cp($ids),
            ]),
            'pluck',
            ['cost', 'id']
          ),
          'map',
          [($c: any): any => R.num($c)]
        ),
        'all',
        []
      )
      L16: for (const [k16, v16] of R.each($lines)) {
        $i = k16
        $l = v16
        if (R.t(($p = R.at($l, 'product') ?? null))) {
          if (!!R.t(R.at($l, 'boutique_dues'))) {
            $owned = F.array_filter(F.array_column(R.at($l, 'boutique_dues'), 'recipe_item_id'))
            $shop = 0
            L17: for (const [, v17] of R.each(
              await Recipe.forLine($p, R.at($l, 'variant') ?? null, R.at($l, 'recipe'))
            )) {
              $r = v17
              if (!F.in_array(R.int(R.prop($r, 'id')), await F.array_map('intval', $owned), true)) {
                $shop = R.add(
                  $shop,
                  R.num(R.call($r, 'effectiveQuantity', [])) *
                    R.num(R.at($costs, R.int(R.prop($r, 'component_product_id'))) ?? 0)
                )
              }
            }
            $lines = R.put(
              $lines,
              [$i, 'cost'],
              R.cp(
                F.round(
                  R.add(
                    F.round(R.cp($shop), 3),
                    F.array_sum(F.array_column(R.at($l, 'boutique_dues'), 'unit_amount'))
                  ),
                  3
                )
              )
            )
          } else {
            $lines = R.put(
              $lines,
              [$i, 'cost'],
              R.cp(
                R.t(R.at($l, 'has_recipe') ?? false)
                  ? await Recipe.unitCost(
                      $p,
                      R.at($l, 'variant') ?? null,
                      R.at($l, 'recipe'),
                      $costs
                    )
                  : (R.at($costs, R.int(R.prop($p, 'id'))) ?? R.num(R.prop($p, 'cost')))
              )
            )
          }
        } else if (!!R.t(R.at($l, 'boutique_dues'))) {
          continue L16
        } else if (R.t(($standalone = R.at($l, 'standalone_addon') ?? null))) {
          $lines = R.put(
            $lines,
            [$i, 'cost'],
            R.cp(
              R.t(R.prop($standalone, 'inventory_product_id'))
                ? F.round(
                    R.num(R.at($costs, R.int(R.prop($standalone, 'inventory_product_id'))) ?? 0) *
                      R.num(AddonStock.each($standalone)),
                    3
                  )
                : 0
            )
          )
        } else if (R.at($l, 'components') != null) {
          L18: for (const [k18, v18] of R.each(R.at($l, 'components'))) {
            $k = k18
            $c = v18
            $unit = F.round(
              R.at($costs, R.int(R.prop(R.at($c, 'product'), 'id'))) ??
                R.num(R.at($c, 'unit_cost')),
              3
            )
            $lines = R.put($lines, [$i, 'components', $k, 'unit_cost'], R.cp($unit))
            $lines = R.put(
              $lines,
              [$i, 'components', $k, 'total_cost'],
              R.cp(F.round(R.num($unit) * R.num(R.at($c, 'quantity')), 3))
            )
          }
          $lines = R.put(
            $lines,
            [$i, 'cost'],
            R.cp(CustomArrangement.materialCost(R.at(R.at($lines, $i), 'components')))
          )
        }
        L19: for (const [k19, v19] of R.each(R.at($l, 'addons') ?? R.l())) {
          $k = k19
          $a = v19
          if (!!R.t(R.at($a, 'inventory_product_id')) && !R.t(R.at($a, 'boutique_due'))) {
            $lines = R.put(
              $lines,
              [$i, 'addons', $k, 'cost'],
              R.cp(
                F.round(
                  R.num(R.at($costs, R.int(R.at($a, 'inventory_product_id'))) ?? 0) *
                    R.num(R.at($a, 'each')),
                  3
                )
              )
            )
          }
        }
      }
      return $lines
    }

    async shelvesOf($lines: any): Promise<any> {
      let $ids: any, $l: any
      $ids = R.cp(F.array_keys(await this.demand($lines)))
      L20: for (const [, v20] of R.each($lines)) {
        $l = v20
        if ((R.at($l, 'product') ?? null) != null) {
          $ids = R.put($ids, [R.NEXT], R.int(R.prop(R.at($l, 'product'), 'id')))
        }
      }
      return F.array_values(F.array_unique(await F.array_map('intval', R.cp($ids))))
    }
  }
)
