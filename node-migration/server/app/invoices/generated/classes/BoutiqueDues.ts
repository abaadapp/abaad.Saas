// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Recipe } from './Recipe.js'
import { Product } from './Product.js'
import { Boutique } from './Boutique.js'
import { BoutiqueComponentDue } from './BoutiqueComponentDue.js'
import { SaleLines } from './SaleLines.js'
import { Vat } from './Vat.js'
import { AddonStock } from './AddonStock.js'
import { PosCashier } from './PosCashier.js'
import { Ledger } from './Ledger.js'
import { StockLedger } from './StockLedger.js'
import { Books } from './Books.js'
import { R, F, DB, ValidationException } from '../../render/runtime.js'

export class BoutiqueDues {
  static fqcn = 'App\\Support\\BoutiqueDues'
  static get SOURCE(): any {
    return R.once(this, 'SOURCE', () => 'مستحقّات البوتيكات')
  }

  static async active($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await R.call(
      R.call(
        R.call(R.call(DB.table('businesses'), 'where', ['id', $businessId]), 'where', [
          'boutiques_enabled',
          true,
        ]),
        'where',
        ['boutique_components_enabled', true]
      ),
      'exists',
      []
    )
  }

  static async cards($businessId: any, $lines: any): Promise<any> {
    let $ids: any, $l: any, $r: any
    $businessId = R.int($businessId)
    $ids = R.l()
    L1: for (const [, v1] of R.each($lines)) {
      $l = v1
      if (R.t(R.at($l, 'has_recipe') ?? false) && R.t(R.at($l, 'product'))) {
        L2: for (const [, v2] of R.each(
          await Recipe.forLine(R.at($l, 'product'), R.at($l, 'variant') ?? null, R.at($l, 'recipe'))
        )) {
          $r = v2
          $ids = R.put($ids, [R.NEXT], R.int(R.prop($r, 'component_product_id')))
        }
      }
    }
    return R.t($ids)
      ? R.call(
          R.call(
            await R.call(
              R.call(Product.query().where('business_id', $businessId), 'whereIn', [
                'id',
                await F.array_unique(R.cp($ids)),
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
      : R.l()
  }

  static async due(
    $source: any,
    $p: any,
    $unitQuantity: any,
    $recipeItemId: any = null,
    $addonId: any = null,
    $pin: any = null
  ): Promise<any> {
    let $price: any, $boutiqueId: any, $boutiqueName: any
    $source = R.s($source)
    $unitQuantity = R.num($unitQuantity)
    if ($recipeItemId != null) $recipeItemId = R.int($recipeItemId)
    if ($addonId != null) $addonId = R.int($addonId)
    $price = F.round(R.num(R.at($pin, 'price') ?? R.prop($p, 'price')), 3)
    $boutiqueId = R.int(R.at($pin, 'boutique_id') ?? R.prop($p, 'boutique_id'))
    $boutiqueName = R.same($boutiqueId, R.int(R.prop($p, 'boutique_id')))
      ? R.prop(await R.prop($p, 'boutique'), 'name')
      : await R.call(Boutique.query().whereKey($boutiqueId), 'value', ['name'])
    return R.m(
      ['source', $source],
      ['recipe_item_id', $recipeItemId],
      ['addon_id', $addonId],
      ['product_id', R.int(R.prop($p, 'id'))],
      ['product_name', R.s(R.prop($p, 'name'))],
      ['boutique_id', $boutiqueId],
      ['boutique_name', $boutiqueName],
      ['unit_price', $price],
      ['unit_quantity', $unitQuantity],
      ['unit_amount', F.round(R.num($price) * R.num($unitQuantity), 3)]
    )
  }

  static live(): any {
    return R.call(BoutiqueComponentDue.query(), 'whereNotNull', ['live_key'])
  }

  static materialId($component: any): any {
    return R.int(
      R.prop(R.at($component, 'product') ?? null, 'id') ?? R.at($component, 'product_id') ?? 0
    )
  }

  static async owned($businessId: any, $lines: any, $pinnedIds: any = R.l()): Promise<any> {
    let $ids: any, $l: any, $r: any, $a: any, $s: any, $c: any
    $businessId = R.int($businessId)
    $ids = R.l()
    L3: for (const [, v3] of R.each($lines)) {
      $l = v3
      if (R.t(R.at($l, 'has_recipe') ?? false) && R.t(R.at($l, 'product'))) {
        L4: for (const [, v4] of R.each(
          await Recipe.forLine(R.at($l, 'product'), R.at($l, 'variant') ?? null, R.at($l, 'recipe'))
        )) {
          $r = v4
          $ids = R.put($ids, [R.NEXT], R.int(R.prop($r, 'component_product_id')))
        }
      }
      L5: for (const [, v5] of R.each(R.at($l, 'addons') ?? R.l())) {
        $a = v5
        $ids = R.put($ids, [R.NEXT], R.int(R.at($a, 'inventory_product_id') ?? 0))
      }
      if (R.t(($s = R.at($l, 'standalone_addon') ?? null))) {
        $ids = R.put($ids, [R.NEXT], R.int(R.prop($s, 'inventory_product_id')))
      }
      L6: for (const [, v6] of R.each(R.at($l, 'components') ?? R.l())) {
        $c = v6
        $ids = R.put($ids, [R.NEXT], R.cp(BoutiqueDues.materialId($c)))
      }
    }
    $ids = R.cp(F.array_values(F.array_unique(await F.array_filter(R.cp($ids)))))
    if (!R.t($ids)) {
      return F.collect()
    }
    $pinnedIds = F.array_map('intval', $pinnedIds)
    return R.call(
      await R.call(
        R.call(
          R.call(
            R.call(
              await R.call(Product.query().where('business_id', $businessId), 'whereIn', [
                'id',
                R.cp($ids),
              ]),
              'where',
              [
                ($q: any): any => {
                  let _t1c1: any
                  return R.call(R.call($q, 'whereNotNull', ['boutique_id']), 'orWhereIn', [
                    'id',
                    R.t((_t1c1 = $pinnedIds)) ? _t1c1 : R.l(0),
                  ])
                },
              ]
            ),
            'with',
            ['boutique:id,name']
          ),
          'withCount',
          ['variants']
        ),
        'get',
        []
      ),
      'keyBy',
      ['id']
    )
  }

  static async price(
    $businessId: any,
    $lines: any,
    $channel: any = null,
    $pinned: any = null
  ): Promise<any> {
    let $owned: any,
      $settling: any,
      $taxed: any,
      $cards: any,
      $errors: any,
      $idx: any,
      $l: any,
      $parent: any,
      $c: any,
      $p: any,
      $dues: any,
      $shop: any,
      $r: any,
      $why: any,
      $standalone: any,
      $each: any,
      $due: any,
      $k: any,
      $a: any
    $businessId = R.int($businessId)
    $lines = R.cp($lines)
    if ($channel != null) $channel = R.s($channel)
    if (!R.t($lines) || !R.t(await BoutiqueDues.active($businessId))) {
      return $lines
    }
    $pinned = R.same($channel, SaleLines.SETTLING) ? ($pinned ?? R.l()) : R.l()
    $owned = await BoutiqueDues.owned($businessId, R.cp($lines), F.array_keys($pinned))
    if (R.t(R.call($owned, 'isEmpty', []))) {
      return $lines
    }
    $settling = R.same($channel, SaleLines.SETTLING)
    $taxed = await Vat.enabled($businessId)
    $cards = await BoutiqueDues.cards($businessId, R.cp($lines))
    $errors = R.l()
    L7: for (const [k7, v7] of R.each($lines)) {
      $idx = k7
      $l = v7
      $parent = R.at($l, 'product') ?? null
      L8: for (const [, v8] of R.each(R.at($l, 'components') ?? R.l())) {
        $c = v8
        $p = await R.call($owned, 'get', [BoutiqueDues.materialId($c)])
        if (R.t($p) && !R.t($settling)) {
          $errors = R.put(
            $errors,
            ['' + 'items.' + R.s($idx)],
            R.cp(
              F.__('«:name» صنفُ بوتيك، ولا يدخل طلبًا مخصَّصًا بعد.', R.m(['name', R.prop($p, 'name')]))
            )
          )
        }
      }
      if (R.t(R.at($l, 'has_recipe') ?? false)) {
        $dues = R.l()
        $shop = 0
        L9: for (const [, v9] of R.each(
          await Recipe.forLine($parent, R.at($l, 'variant') ?? null, R.at($l, 'recipe'))
        )) {
          $r = v9
          $p = await R.call($owned, 'get', [R.int(R.prop($r, 'component_product_id'))])
          if (!R.t($p)) {
            $shop = R.add(
              $shop,
              R.num(R.call($r, 'effectiveQuantity', [])) *
                R.num(R.at($cards, R.int(R.prop($r, 'component_product_id'))) ?? 0)
            )
            continue L9
          }
          $why = BoutiqueDues.refusal(
            $p,
            R.num(R.prop($r, 'quantity')),
            R.num(R.prop($r, 'wastage_percent')),
            $parent,
            $taxed
          )
          if ($why != null && !R.t($settling)) {
            $errors = R.put($errors, ['' + 'items.' + R.s($idx)], R.cp($why))
            continue L9
          }
          $dues = R.put(
            $dues,
            [R.NEXT],
            R.cp(
              await BoutiqueDues.due(
                BoutiqueComponentDue.RECIPE,
                $p,
                R.num(R.prop($r, 'quantity')),
                R.int(R.prop($r, 'id')),
                undefined,
                R.at($pinned, R.prop($p, 'id')) ?? null
              )
            )
          )
        }
        if (R.t($dues)) {
          $lines = R.put($lines, [$idx, 'boutique_dues'], R.cp($dues))
          $lines = R.put(
            $lines,
            [$idx, 'cost'],
            R.cp(
              F.round(
                R.add(
                  F.round(R.cp($shop), 3),
                  F.array_sum(F.array_column(R.cp($dues), 'unit_amount'))
                ),
                3
              )
            )
          )
        }
      }
      $standalone = R.at($l, 'standalone_addon') ?? null
      if (
        R.t($standalone) &&
        R.t(
          ($p = await R.call($owned, 'get', [R.int(R.prop($standalone, 'inventory_product_id'))]))
        )
      ) {
        $each = AddonStock.each($standalone)
        $why = BoutiqueDues.refusal($p, $each, 0, null, $taxed)
        if ($why != null && !R.t($settling)) {
          $errors = R.put($errors, ['' + 'items.' + R.s($idx)], R.cp($why))
        } else {
          $due = await BoutiqueDues.due(
            BoutiqueComponentDue.ADDON,
            $p,
            $each,
            undefined,
            R.int(R.prop($standalone, 'id')),
            R.at($pinned, R.prop($p, 'id')) ?? null
          )
          $lines = R.put($lines, [$idx, 'boutique_dues'], R.l($due))
          $lines = R.put($lines, [$idx, 'cost'], R.cp(R.at($due, 'unit_amount')))
        }
      }
      L10: for (const [k10, v10] of R.each(R.at($l, 'addons') ?? R.l())) {
        $k = k10
        $a = v10
        $p = await R.call($owned, 'get', [R.int(R.at($a, 'inventory_product_id') ?? 0)])
        if (!R.t($p)) {
          continue L10
        }
        $each = R.num(R.at($a, 'each') ?? 0)
        $why = BoutiqueDues.refusal($p, $each, 0, $parent, $taxed)
        if ($why != null && !R.t($settling)) {
          $errors = R.put($errors, ['' + 'items.' + R.s($idx) + '.addons'], R.cp($why))
          continue L10
        }
        $due = await BoutiqueDues.due(
          BoutiqueComponentDue.ADDON,
          $p,
          $each,
          undefined,
          R.int(R.prop(R.at($a, 'addon'), 'id')),
          R.at($pinned, R.prop($p, 'id')) ?? null
        )
        $lines = R.put($lines, [$idx, 'addons', $k, 'boutique_due'], R.cp($due))
        $lines = R.put($lines, [$idx, 'addons', $k, 'cost'], R.cp(R.at($due, 'unit_amount')))
      }
    }
    if (R.t($errors)) {
      R.raise(ValidationException.withMessages(R.cp($errors)))
    }
    return $lines
  }

  static refusal($p: any, $unitQuantity: any, $wastage: any, $parent: any, $taxed: any): any {
    $unitQuantity = R.num($unitQuantity)
    $wastage = R.num($wastage)
    $taxed = R.t($taxed)
    return R.t($taxed)
      ? F.__(
          '«:name» صنفُ بوتيك، ومستحقُّ البوتيك لا يُحسب بعد في متجرٍ يحتسب الضريبة.',
          R.m(['name', R.prop($p, 'name')])
        )
      : R.prop($parent, 'boutique_id') != null
        ? F.__(
            '«:parent» صنفُ بوتيك، فلا يحمل صنفَ بوتيكٍ آخر («:name»).',
            R.m(['parent', R.prop($parent, 'name')], ['name', R.prop($p, 'name')])
          )
        : R.int(R.prop($p, 'variants_count')) > 0
          ? F.__(
              '«:name» صنفُ بوتيكٍ له مقاسات — لا يدخل باقةً ولا إضافةً حتى يُحفظ سعرُ مقاسه.',
              R.m(['name', R.prop($p, 'name')])
            )
          : R.cmp($wastage, 0) > 0
            ? F.__(
                '«:name» صنفُ بوتيك بنسبة فاقد — اجعل فاقدَه صفرًا في الوصفة.',
                R.m(['name', R.prop($p, 'name')])
              )
            : R.cmp($unitQuantity, 0) <= 0 ||
                F.abs(R.num($unitQuantity) - F.round($unitQuantity)) > 0.0001
              ? F.__(
                  '«:name» صنفُ بوتيك بكمّيّةٍ كسريّة — يُؤخذ قطعًا كاملة.',
                  R.m(['name', R.prop($p, 'name')])
                )
              : R.num(R.prop($p, 'price')) <= 0
                ? F.__(
                    '«:name» صنفُ بوتيك بلا سعر — لا يُعرف مستحقُّه.',
                    R.m(['name', R.prop($p, 'name')])
                  )
                : null
  }

  static async returnPieces($order: any, $rowId: any, $back: any, $reason: any): Promise<any> {
    let $row: any, $qty: any, $key: any, $settled: any, $amount: any, $reversal: any
    $rowId = R.int($rowId)
    $back = R.int($back)
    $reason = R.s($reason)
    if (R.cmp($back, 0) <= 0) {
      return null
    }
    $row = await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(BoutiqueDues.live(), 'where', ['business_id', R.prop($order, 'business_id')]),
              'where',
              ['order_id', R.prop($order, 'id')]
            ),
            'whereNull',
            ['kept_reason']
          ),
          'whereKey',
          [$rowId]
        ),
        'lockForUpdate',
        []
      ),
      'first',
      []
    )
    $qty = R.t($row) ? R.int(F.round(R.num(R.prop($row, 'quantity')))) : 0
    if (!R.t($row) || R.cmp($back, $qty) > 0) {
      R.raise(
        ValidationException.withMessages(
          R.m(['lines', F.__('قطع البوتيك في هذا البند تغيّرت قبل لحظة — افتح الفاتورة من جديد.')])
        )
      )
    }
    $key = R.s(R.prop($row, 'live_key'))
    $settled = R.prop($row, 'boutique_settlement_id') != null
    $amount = F.round(R.num(R.prop($row, 'unit_price')) * R.num($back), 3)
    await BoutiqueDues.undo($row, $reason)
    if (R.cmp($qty, $back) > 0) {
      await BoutiqueComponentDue.query().create(
        R.m(
          ['business_id', R.prop($row, 'business_id')],
          ['order_id', R.prop($row, 'order_id')],
          ['order_item_id', R.prop($row, 'order_item_id')],
          ['order_item_addon_id', R.prop($row, 'order_item_addon_id')],
          ['boutique_id', R.prop($row, 'boutique_id')],
          ['boutique_name', R.prop($row, 'boutique_name')],
          ['source', R.prop($row, 'source')],
          ['recipe_item_id', R.prop($row, 'recipe_item_id')],
          ['addon_id', R.prop($row, 'addon_id')],
          ['product_id', R.prop($row, 'product_id')],
          ['product_name', R.prop($row, 'product_name')],
          ['unit_price', R.prop($row, 'unit_price')],
          ['unit_quantity', R.prop($row, 'unit_quantity')],
          ['quantity', R.num($qty) - R.num($back)],
          ['amount', F.round(R.num(R.prop($row, 'unit_price')) * (R.num($qty) - R.num($back)), 3)],
          ['kind', BoutiqueComponentDue.DUE],
          ['live_key', $key],
          ['user_id', R.call(F.auth(), 'id', [])],
          ['occurred_at', F.now()],
          ['period_at', R.t($settled) ? F.now() : R.prop($row, 'period_at')]
        )
      )
    }
    $reversal = await R.call(
      BoutiqueComponentDue.query().where('reverses_id', R.prop($row, 'id')),
      'firstOrFail',
      []
    )
    if (R.cmp($amount, 0) > 0) {
      await Ledger.post(
        R.int(R.prop($order, 'business_id')),
        F.__(
          'قطعة بوتيك عادت بإشعار إرجاع — :product، فاتورة :number',
          R.m(['product', R.prop($row, 'product_name')], ['number', R.prop($order, 'number')])
        ),
        R.l(
          R.m(['account', 'boutique_payable'], ['debit', $amount]),
          R.m(['account', 'cogs'], ['credit', $amount])
        ),
        F.now(),
        BoutiqueDues.SOURCE,
        R.prop($order, 'branch_id'),
        (await PosCashier.id()) ?? R.call(F.auth(), 'id', []),
        $reversal
      )
    }
    await StockLedger.move(
      R.int(R.prop($order, 'business_id')),
      R.prop($order, 'branch_id'),
      R.m([R.int(R.prop($row, 'product_id')), $back]),
      StockLedger.CORRECTION,
      (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
      R.s(R.prop($order, 'number')) + ' — ' + R.s($reason)
    )
  }

  static async undo($row: any, $reason: any): Promise<any> {
    let $settled: any, $user: any, $back: any
    if ($reason != null) $reason = R.s($reason)
    await R.call($row, 'update', [R.m(['live_key', null])])
    $settled = R.prop($row, 'boutique_settlement_id') != null
    $user = (await PosCashier.id()) ?? R.call(F.auth(), 'id', [])
    await R.call(await Books.liveEntriesFor($row), 'each', [
      async ($e: any) => await Ledger.reverse($e, null, $user, $reason),
    ])
    $back = await BoutiqueComponentDue.query().create(
      R.m(
        ['business_id', R.prop($row, 'business_id')],
        ['order_id', R.prop($row, 'order_id')],
        ['order_item_id', R.prop($row, 'order_item_id')],
        ['order_item_addon_id', R.prop($row, 'order_item_addon_id')],
        ['boutique_id', R.prop($row, 'boutique_id')],
        ['boutique_name', R.prop($row, 'boutique_name')],
        ['source', R.prop($row, 'source')],
        ['recipe_item_id', R.prop($row, 'recipe_item_id')],
        ['addon_id', R.prop($row, 'addon_id')],
        ['product_id', R.prop($row, 'product_id')],
        ['product_name', R.prop($row, 'product_name')],
        ['unit_price', R.prop($row, 'unit_price')],
        ['unit_quantity', R.prop($row, 'unit_quantity')],
        ['quantity', -R.num(R.prop($row, 'quantity'))],
        ['amount', -R.num(R.prop($row, 'amount'))],
        ['waits', R.t(R.prop($row, 'waits'))],
        ['reverses_id', R.prop($row, 'id')],
        ['kind', R.t($settled) ? BoutiqueComponentDue.CREDIT : BoutiqueComponentDue.REVERSAL],
        ['reason', $reason],
        ['user_id', R.call(F.auth(), 'id', [])],
        ['occurred_at', F.now()],
        ['period_at', R.t($settled) ? F.now() : R.prop($row, 'period_at')]
      )
    )
    if (R.t($settled) && R.num(R.prop($row, 'amount')) > 0) {
      await Ledger.post(
        R.int(R.prop($row, 'business_id')),
        F.__(
          'رصيد للمتجر على :name — :product',
          R.m(['name', R.prop($row, 'boutique_name')], ['product', R.prop($row, 'product_name')])
        ),
        R.l(
          R.m(['account', 'boutique_receivable'], ['debit', R.num(R.prop($row, 'amount'))]),
          R.m(['account', 'boutique_payable'], ['credit', R.num(R.prop($row, 'amount'))])
        ),
        F.now(),
        BoutiqueDues.SOURCE,
        R.prop(await R.prop($row, 'order'), 'branch_id'),
        $user,
        $back
      )
    }
  }
}
R.register(BoutiqueDues)
