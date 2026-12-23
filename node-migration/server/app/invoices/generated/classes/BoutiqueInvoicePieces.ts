// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { AddonStock } from './AddonStock.js'
import { BoutiqueMoney } from './BoutiqueMoney.js'
import { BoutiqueInvoiceLine } from './BoutiqueInvoiceLine.js'
import { Money } from './Money.js'
import { Baisa } from './Baisa.js'
import { BoutiqueInvoiceDues } from './BoutiqueInvoiceDues.js'
import { BoutiqueReturns } from './BoutiqueReturns.js'
import { CustomerInvoiceItem } from './CustomerInvoiceItem.js'
import { Product } from './Product.js'
import { RecipeItem } from './RecipeItem.js'
import { ProductVariant } from './ProductVariant.js'
import { Addon } from './Addon.js'
import { Recipe } from './Recipe.js'
import { BoutiqueDues } from './BoutiqueDues.js'
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { BoutiqueComponentDue } from './BoutiqueComponentDue.js'
import { R, F, ValidationException, DB } from '../../render/runtime.js'

export class BoutiqueInvoicePieces {
  static fqcn = 'App\\Support\\BoutiqueInvoicePieces'

  static addon($a: any, $qty: any, $itemId: any): any {
    $qty = R.num($qty)
    if ($itemId != null) $itemId = R.int($itemId)
    return R.m(
      ['addon', $a],
      ['inventory_product_id', R.prop($a, 'inventory_product_id')],
      ['each', AddonStock.each($a)],
      ['qty', $qty],
      ['item_id', $itemId]
    )
  }

  static amountB($due: any, $quantity: any): any {
    $quantity = R.num($quantity)
    return BoutiqueMoney.gross($quantity, R.at($due, 'unit_price'))
  }

  static askable($lines: any): any {
    return R.call(
      R.call(
        R.call(
          R.call($lines, 'filter', [
            ($l: any): any =>
              R.same(R.prop($l, 'kind'), BoutiqueInvoiceLine.PIECE) &&
              R.prop($l, 'voided_at') == null &&
              R.num(R.prop($l, 'quantity')) > R.num(R.prop($l, 'asked_quantity')),
          ]),
          'map',
          [
            ($l: any): any =>
              R.m(
                ['key', 'p' + R.s(R.prop($l, 'id'))],
                ['item_id', R.int(R.prop($l, 'customer_invoice_item_id'))],
                ['name', R.s(R.prop($l, 'name'))],
                ['parent', R.s(R.prop($l, 'parent_name'))],
                ['boutique', R.s(R.prop($l, 'boutique_name'))],
                [
                  'left',
                  F.round(R.num(R.prop($l, 'quantity')) - R.num(R.prop($l, 'asked_quantity')), 3),
                ],
                ['each', 0],
                ['on_sheet', true],
                ['piece', true]
              ),
          ]
        ),
        'values',
        []
      ),
      'all',
      []
    )
  }

  static async assertCovered($invoice: any, $pieces: any, $items: any = null): Promise<any> {
    let $currency: any, $paid: any, $left: any, $line: any, $group: any, $due: any, $has: any
    $currency = await Money.of(R.int(R.prop($invoice, 'business_id')))
    $paid = R.call(F.collect(await BoutiqueInvoicePieces.lines($invoice, $items)), 'keyBy', [
      'item_id',
    ])
    $left = ($b: any): any => {
      $b = R.int($b)
      return Money.format(Baisa.toMoney($b), $currency)
    }
    L1: for (const [k1, v1] of R.each(R.call(F.collect($pieces), 'groupBy', ['line']))) {
      $line = k1
      $group = v1
      $due = R.int(
        await R.call($group, 'sum', [
          ($p: any): any => BoutiqueInvoicePieces.amountB(R.at($p, 'due'), R.at($p, 'quantity')),
        ])
      )
      $has = R.int(R.at(R.at($paid, $line), 'paid_b'))
      if (R.cmp($has, $due) < 0) {
        R.raise(
          ValidationException.withMessages(
            R.m([
              'items',
              F.__(
                '«:name»: يبقى منها بعد الخصم :left، وللبوتيكات عن قطعها :due. خفّف خصمها :by على الأقلّ أو راجع سعرها.',
                R.m(
                  ['name', R.at(R.at($paid, $line), 'description')],
                  ['left', $left($has)],
                  ['due', $left($due)],
                  ['by', $left(R.num($due) - R.num($has))]
                )
              ),
            ])
          )
        )
      }
    }
    $due = R.int(
      await R.call(F.collect($pieces), 'sum', [
        ($p: any): any => BoutiqueInvoicePieces.amountB(R.at($p, 'due'), R.at($p, 'quantity')),
      ])
    )
    $has = Baisa.of(
      F.max(
        0,
        F.round(R.num(R.prop($invoice, 'subtotal')) - R.num(R.prop($invoice, 'discount_total')), 3)
      )
    )
    if (R.cmp($has, $due) < 0) {
      R.raise(
        ValidationException.withMessages(
          R.m([
            'items',
            F.__(
              'ما يبقى من الطلب بعد الخصم (:left) أقلّ ممّا يُستحقّ للبوتيكات عن أصنافها فيه (:due). خفّف الخصم أو راجع الأسعار.',
              R.m(['left', $left($has)], ['due', $left($due)])
            ),
          ])
        )
      )
    }
  }

  static cost($businessId: any, $start: any, $end: any, $branchId: any): any {
    $businessId = R.int($businessId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(DB.table('journal_lines'), 'join', [
                      'journal_entries',
                      'journal_entries.id',
                      '=',
                      'journal_lines.journal_entry_id',
                    ]),
                    'join',
                    ['accounts', 'accounts.id', '=', 'journal_lines.account_id']
                  ),
                  'where',
                  ['journal_entries.business_id', $businessId]
                ),
                'where',
                ['journal_entries.posted', true]
              ),
              'where',
              ['accounts.system_key', 'cogs']
            ),
            'whereIn',
            [
              'journal_entries.source',
              R.l(BoutiqueInvoiceDues.PIECE_ACCRUAL, BoutiqueReturns.SOURCE),
            ]
          ),
          'when',
          [
            $start,
            ($q: any): any =>
              R.call($q, 'where', [
                'journal_entries.entry_date',
                '>=',
                R.call($start, 'toDateString', []),
              ]),
          ]
        ),
        'when',
        [
          $end,
          ($q: any): any =>
            R.call($q, 'where', [
              'journal_entries.entry_date',
              '<',
              R.call($end, 'toDateString', []),
            ]),
        ]
      ),
      'when',
      [$branchId, ($q: any): any => R.call($q, 'where', ['journal_entries.branch_id', $branchId])]
    )
  }

  static async lines($invoice: any, $items: any = null): Promise<any> {
    let $bid: any,
      $products: any,
      $recipes: any,
      $variants: any,
      $addonIds: any,
      $addons: any,
      $out: any,
      $at: any,
      $item: any,
      $product: any,
      $addon: any,
      $variant: any,
      $recipe: any
    $items ??= await R.call(
      R.call(
        R.call(
          R.call(
            CustomerInvoiceItem.query().where('customer_invoice_id', R.prop($invoice, 'id')),
            'whereNull',
            ['order_item_id']
          ),
          'orderBy',
          ['sort_order']
        ),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
    $bid = R.int(R.prop($invoice, 'business_id'))
    $products = R.call(
      await R.call(
        R.call(R.call(Product.query().withTrashed(), 'where', ['business_id', $bid]), 'whereIn', [
          'id',
          R.call(R.call(await R.call($items, 'pluck', ['product_id']), 'filter', []), 'unique', []),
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
    $variants = R.call(
      await R.call(
        R.call(ProductVariant.query().where('business_id', $bid), 'whereIn', [
          'id',
          R.call(
            R.call(
              R.call($items, 'map', [
                ($i: any): any => R.int(R.at(R.at(R.prop($i, 'details'), 'variant'), 'id') ?? 0),
              ]),
              'filter',
              []
            ),
            'unique',
            []
          ),
        ]),
        'get',
        []
      ),
      'keyBy',
      ['id']
    )
    $addonIds = R.call(
      R.call(
        R.call(await R.call($items, 'pluck', ['addon_id']), 'merge', [
          R.call($items, 'flatMap', [
            ($i: any): any =>
              F.array_column(R.arr(R.at(R.prop($i, 'details'), 'included') ?? R.l()), 'addon_id'),
          ]),
        ]),
        'filter',
        []
      ),
      'unique',
      []
    )
    $addons = R.call(
      await R.call(
        R.call(Addon.query().where('business_id', $bid), 'whereIn', ['id', $addonIds]),
        'get',
        []
      ),
      'keyBy',
      ['id']
    )
    $out = R.l()
    $at = R.l()
    L2: for (const [, v2] of R.each($items)) {
      $item = v2
      $product = await R.call($products, 'get', [R.prop($item, 'product_id')])
      $addon = await R.call($addons, 'get', [R.prop($item, 'addon_id')])
      if ($addon != null && R.at($at, R.prop($item, 'parent_item_id')) != null) {
        $out = R.put(
          $out,
          [R.at($at, R.prop($item, 'parent_item_id')), 'addons', R.NEXT],
          R.cp(
            BoutiqueInvoicePieces.addon(
              $addon,
              R.num(R.prop($item, 'quantity')),
              R.int(R.prop($item, 'id'))
            )
          )
        )
        $out = R.put(
          $out,
          [R.at($at, R.prop($item, 'parent_item_id')), 'paid_b'],
          R.add(
            R.at(R.at($out, R.at($at, R.prop($item, 'parent_item_id'))), 'paid_b'),
            Baisa.of(R.num(R.prop($item, 'line_total')))
          )
        )
        continue L2
      }
      $variant = await R.call($variants, 'get', [
        R.int(R.at(R.at(R.prop($item, 'details'), 'variant'), 'id') ?? 0),
      ])
      $recipe = R.t($product)
        ? ((await R.call($recipes, 'get', [R.prop($product, 'id')])) ?? F.collect())
        : F.collect()
      $at = R.put($at, [R.prop($item, 'id')], R.cp(F.count(R.cp($out))))
      $out = R.put(
        $out,
        [R.NEXT],
        R.m(
          ['item_id', R.int(R.prop($item, 'id'))],
          ['description', R.s(R.prop($item, 'description'))],
          ['paid_b', Baisa.of(R.num(R.prop($item, 'line_total')))],
          ['product', $product],
          ['variant', $variant],
          ['qty', R.num(R.prop($item, 'quantity'))],
          ['has_recipe', $product != null && R.t(await Recipe.has($product, $variant, $recipe))],
          ['recipe', $recipe],
          ['standalone_addon', $product == null ? $addon : null],
          ['components', R.l()],
          [
            'addons',
            R.call(
              R.call(
                R.call(
                  await R.call(
                    F.collect(R.arr(R.at(R.prop($item, 'details'), 'included') ?? R.l())),
                    'map',
                    [
                      async ($i: any) => {
                        let $a: any
                        return R.t(
                          ($a = await R.call($addons, 'get', [R.int(R.at($i, 'addon_id') ?? 0)]))
                        )
                          ? BoutiqueInvoicePieces.addon($a, R.num(R.at($i, 'quantity') ?? 1), null)
                          : null
                      },
                    ]
                  ),
                  'filter',
                  []
                ),
                'values',
                []
              ),
              'all',
              []
            ),
          ]
        )
      )
    }
    return $out
  }

  static async of($invoice: any, $items: any = null): Promise<any> {
    let $out: any, $l: any, $add: any, $d: any, $n: any, $a: any
    if (
      ($items == null && R.t(await R.call($invoice, 'coversOrders', []))) ||
      !R.t(await BoutiqueDues.active(R.int(R.prop($invoice, 'business_id')))) ||
      !R.t(
        await BoutiqueSwitches.on(
          R.int(R.prop($invoice, 'business_id')),
          BoutiqueSwitches.INVOICE_PIECES
        )
      )
    ) {
      return R.l()
    }
    $out = R.l()
    L3: for (const [, v3] of R.each(
      await BoutiqueDues.price(
        R.int(R.prop($invoice, 'business_id')),
        await BoutiqueInvoicePieces.lines($invoice, $items)
      )
    )) {
      $l = v3
      $add = ($d: any, $times: any, $key: any, $itemId: any): any => {
        $times = R.num($times)
        $key = R.s($key)
        $itemId = R.int($itemId)
        $out = R.put(
          $out,
          [R.NEXT],
          R.m(
            ['item_id', $itemId],
            ['line', R.at($l, 'item_id')],
            ['parent', R.at($l, 'description')],
            ['key', $key],
            ['due', $d],
            ['quantity', BoutiqueInvoicePieces.whole($d, $times)]
          )
        )
      }
      L4: for (const [, v4] of R.each(R.at($l, 'boutique_dues') ?? R.l())) {
        $d = v4
        $add(
          $d,
          R.num(R.at($l, 'qty')),
          R.same(R.at($d, 'source'), BoutiqueComponentDue.RECIPE)
            ? 'r' + R.s(R.at($d, 'recipe_item_id'))
            : 's' + R.s(R.at($d, 'addon_id')),
          R.at($l, 'item_id')
        )
      }
      L5: for (const [k5, v5] of R.each(R.at($l, 'addons') ?? R.l())) {
        $n = k5
        $a = v5
        if (R.t(($d = R.at($a, 'boutique_due') ?? null))) {
          $add(
            $d,
            R.num(R.at($a, 'qty')),
            'a' + R.s(R.at($d, 'addon_id')) + R.s(R.at($a, 'item_id') == null ? ':' + R.s($n) : ''),
            R.at($a, 'item_id') ?? R.at($l, 'item_id')
          )
        }
      }
    }
    return $out
  }

  static async preview($invoice: any, $seesMoney: any, $unsaved: any = false): Promise<any> {
    let $bid: any, $items: any, $pieces: any, $e: any, $refusal: any, $bundles: any
    $seesMoney = R.t($seesMoney)
    $unsaved = R.t($unsaved)
    $bid = R.int(R.prop($invoice, 'business_id'))
    if (!R.t(await BoutiqueSwitches.on($bid, BoutiqueSwitches.INVOICE_PIECES))) {
      return null
    }
    if (!R.t(await BoutiqueDues.active($bid))) {
      return R.m(
        ['bundles', R.l()],
        ['refusal', null],
        [
          'inactive',
          await R.call(
            R.call(R.call(DB.table('businesses'), 'where', ['id', $bid]), 'where', [
              'boutiques_enabled',
              true,
            ]),
            'exists',
            []
          ),
        ]
      )
    }
    $items = R.t($unsaved) ? await BoutiqueInvoicePieces.unsaved($invoice) : null
    try {
      $pieces = await BoutiqueInvoicePieces.of($invoice, $items)
      if (R.same($pieces, R.l())) {
        return null
      }
    } catch (err: any) {
      if (R.isA(err, 'Illuminate\\Validation\\ValidationException')) {
        $e = err
        return R.m(
          ['bundles', R.l()],
          [
            'refusal',
            R.t($seesMoney)
              ? R.s(
                  await R.call(
                    R.call(F.collect(R.call($e, 'errors', [])), 'flatten', []),
                    'first',
                    []
                  )
                )
              : F.__('تعذّر حساب قطع البوتيك في هذه الفاتورة — راجع بنودها قبل الإصدار.'),
          ],
          ['inactive', false]
        )
      } else throw err
    }
    try {
      await BoutiqueInvoicePieces.assertCovered($invoice, $pieces, $items)
      $refusal = null
    } catch (err: any) {
      if (R.isA(err, 'Illuminate\\Validation\\ValidationException')) {
        $e = err
        $refusal = R.t($seesMoney)
          ? R.s(
              await R.call(R.call(F.collect(R.call($e, 'errors', [])), 'flatten', []), 'first', [])
            )
          : F.__('الخصم يأكل ما للبوتيكات عن قطعها في هذه الفاتورة — خفّف الخصم قبل الإصدار.')
      } else throw err
    }
    $bundles = R.call(
      R.call(
        await R.call(R.call(F.collect($pieces), 'groupBy', ['line']), 'map', [
          async ($g: any) =>
            R.m(
              ['name', R.s(R.at(await R.call($g, 'first', []), 'parent'))],
              [
                'boutiques',
                R.call(
                  R.call(
                    R.call(
                      R.call(await R.call($g, 'pluck', ['due.boutique_name']), 'map', [
                        ($n: any): any => R.s($n),
                      ]),
                      'unique',
                      []
                    ),
                    'values',
                    []
                  ),
                  'all',
                  []
                ),
              ],
              ['pieces', R.int(F.round(await R.call($g, 'sum', ['quantity'])))]
            ),
        ]),
        'values',
        []
      ),
      'all',
      []
    )
    return R.m(['bundles', $bundles], ['refusal', $refusal], ['inactive', false])
  }

  static async readsOn($invoice: any): Promise<any> {
    return (
      R.t(
        await BoutiqueSwitches.on(
          R.int(R.prop($invoice, 'business_id')),
          BoutiqueSwitches.INVOICE_PIECES
        )
      ) ||
      R.t(
        await R.call(
          R.call(
            BoutiqueInvoiceLine.query().where('customer_invoice_id', R.prop($invoice, 'id')),
            'where',
            ['kind', BoutiqueInvoiceLine.PIECE]
          ),
          'exists',
          []
        )
      )
    )
  }

  static async saleLines($invoice: any): Promise<any> {
    return await BoutiqueInvoicePieces.lines($invoice)
  }

  static async unsaved($draft: any): Promise<any> {
    let $items: any, $groups: any, $i: any, $g: any, $p: any
    $items = R.call(
      R.call(
        R.call(await R.prop($draft, 'items'), 'filter', [
          ($i: any): any => R.prop($i, 'order_item_id') == null,
        ]),
        'values',
        []
      ),
      'map',
      [
        ($i: any, $n: any): any =>
          R.call(R.clone($i), 'forceFill', [R.m(['id', R.add($n, 1)], ['parent_item_id', null])]),
      ]
    )
    $groups = R.l()
    L6: for (const [, v6] of R.each($items)) {
      $i = v6
      if (($g = R.call($i, 'getAttribute', ['group'])) != null) {
        $groups = R.put($groups, [$g], R.cp(R.prop($i, 'id')))
      }
    }
    L7: for (const [, v7] of R.each($items)) {
      $i = v7
      if (($p = await R.call($i, 'getAttribute', ['parent'])) != null) {
        R.setProp($i, 'parent_item_id', R.at($groups, $p) ?? null)
      }
    }
    return $items
  }

  static unverified($line: any): any {
    return F.max(
      0,
      F.round(
        R.num(R.prop($line, 'asked_quantity')) -
          R.num(R.prop($line, 'returned_quantity')) -
          R.num(R.prop($line, 'lost_quantity')),
        3
      )
    )
  }

  static async waiting($invoice: any): Promise<any> {
    return R.call(
      R.call(
        R.call(
          R.call(
            await R.call(
              R.call(
                R.call(
                  R.call(
                    BoutiqueInvoiceLine.query().where(
                      'customer_invoice_id',
                      R.prop($invoice, 'id')
                    ),
                    'where',
                    ['kind', BoutiqueInvoiceLine.PIECE]
                  ),
                  'whereNull',
                  ['voided_at']
                ),
                'orderBy',
                ['id']
              ),
              'get',
              []
            ),
            'map',
            [
              ($l: any): any =>
                R.m(
                  ['id', R.int(R.prop($l, 'id'))],
                  ['name', R.s(R.prop($l, 'name'))],
                  ['parent', R.s(R.prop($l, 'parent_name'))],
                  ['boutique', R.s(R.prop($l, 'boutique_name'))],
                  ['left', BoutiqueInvoicePieces.unverified($l)]
                ),
            ]
          ),
          'filter',
          [($r: any): any => R.cmp(R.at($r, 'left'), 0) > 0]
        ),
        'values',
        []
      ),
      'all',
      []
    )
  }

  static whole($d: any, $times: any): any {
    let $quantity: any
    $times = R.num($times)
    $quantity = F.round(R.num(R.at($d, 'unit_quantity')) * R.num($times), 3)
    if (R.cmp($quantity, 0) <= 0 || F.abs(R.num($quantity) - F.round($quantity)) > 0.0001) {
      R.raise(
        ValidationException.withMessages(
          R.m([
            'items',
            F.__(
              '«:name» صنفُ بوتيك بكمّيّةٍ كسريّة — يُؤخذ قطعًا كاملة.',
              R.m(['name', R.at($d, 'product_name')])
            ),
          ])
        )
      )
    }
    return $quantity
  }
}
R.register(BoutiqueInvoicePieces)
