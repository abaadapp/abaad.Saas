// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { BoutiqueSettlement } from '../../../invoices/generated/classes/BoutiqueSettlement.js'
import { BoutiqueReturn } from '../../../invoices/generated/classes/BoutiqueReturn.js'
import { OrderStatus } from './OrderStatus.js'
import { BoutiqueDues } from './BoutiqueDues.js'
import { BoutiqueAccess } from './BoutiqueAccess.js'
import { BoutiquePieceCheck } from './BoutiquePieceCheck.js'
import { OrderItem } from './OrderItem.js'
import { StockLedger } from '../../../invoices/generated/classes/StockLedger.js'
import { PosCashier } from '../../../invoices/generated/classes/PosCashier.js'
import { SettlementRefused } from '../../../invoices/generated/classes/SettlementRefused.js'
import { Order } from './Order.js'
import { Business } from '../../../invoices/generated/classes/Business.js'
import { Product } from '../../../invoices/generated/classes/Product.js'
import { ProductVariant } from '../../../invoices/generated/classes/ProductVariant.js'
import { Recipe } from '../../../invoices/generated/classes/Recipe.js'
import { R, F, ValidationException, DB } from '../../render/runtime.js'
import { BoutiqueReturns as Base } from '../../../invoices/generated/classes/BoutiqueReturns.js'
import { extend } from '../../render/extend.js'

export const BoutiqueReturns: any = extend(
  Base,
  class extends (Base as any) {
    static async askableLines($order: any): Promise<any> {
      return R.call(
        await R.call(await BoutiqueReturns.unsettledLines($order), 'filter', [
          async ($i: any) => await BoutiqueReturns.returnsItself($order, $i),
        ]),
        'values',
        []
      )
    }

    static async asksOnDecrease($order: any, $item: any): Promise<any> {
      return (
        R.prop($item, 'boutique_id') != null &&
        R.prop($item, 'boutique_settlement_id') == null &&
        R.t(R.call($order, 'hasLeftShop', [])) &&
        R.t(await BoutiqueReturns.returnsItself($order, $item))
      )
    }

    static async cancelQuestion($order: any, $user: any): Promise<any> {
      let $settled: any, _t1: any, $sheets: any, $pieces: any, $leftShop: any, $askable: any
      if (R.same(R.prop($order, 'status'), OrderStatus.CANCELLED)) {
        return R.m(
          ['pieces', R.l()],
          ['lines', R.l()],
          ['unsettled', R.l()],
          ['maybe_left', R.l()],
          ['left_shop', false]
        )
      }
      $settled = await BoutiqueReturns.settledLines($order)
      $sheets = await R.call(
        R.call(
          BoutiqueSettlement.query().where('business_id', R.prop($order, 'business_id')),
          'whereIn',
          [
            'id',
            R.t(
              (_t1 = R.call(
                R.call(await R.call($settled, 'pluck', ['boutique_settlement_id']), 'unique', []),
                'all',
                []
              ))
            )
              ? _t1
              : R.l(0),
          ]
        ),
        'pluck',
        ['number', 'id']
      )
      $pieces = R.t(await BoutiqueDues.reachableFor($order))
        ? F.array_values(
            F.array_filter(
              await BoutiqueDues.piecesOf($order),
              ($p: any): any => R.at($p, 'state') == null
            )
          )
        : R.l()
      $leftShop = R.call($order, 'hasLeftShop', [])
      $askable = async () =>
        R.call(
          R.call(
            R.call(await BoutiqueReturns.askableLines($order), 'map', [
              ($i: any): any =>
                R.m(
                  ['id', R.prop($i, 'id')],
                  ['name', R.prop($i, 'name')],
                  ['quantity', R.int(R.prop($i, 'quantity'))]
                ),
            ]),
            'values',
            []
          ),
          'all',
          []
        )
      return R.m(
        ['pieces', await BoutiqueAccess.pieces($pieces, $user)],
        [
          'lines',
          R.call(
            R.call(
              R.call($settled, 'map', [
                ($i: any): any =>
                  R.m(
                    ['id', R.prop($i, 'id')],
                    ['name', R.prop($i, 'name')],
                    ['quantity', R.int(R.prop($i, 'quantity'))],
                    ['sheet', R.at($sheets, R.prop($i, 'boutique_settlement_id')) ?? null]
                  ),
              ]),
              'values',
              []
            ),
            'all',
            []
          ),
        ],
        ['unsettled', R.t($leftShop) ? await $askable() : R.l()],
        ['maybe_left', R.t($leftShop) ? R.l() : await $askable()],
        ['left_shop', $leftShop]
      )
    }

    static checkWhy($condition: any): any {
      let _t1: any
      $condition = R.s($condition)
      return (
        (_t1 = $condition),
        R.same(_t1, BoutiquePieceCheck.DAMAGED)
          ? F.__('مرتجع بوتيك تالف')
          : R.same(_t1, BoutiquePieceCheck.LOST)
            ? F.__('مرتجع بوتيك لم يعد')
            : F.__('مرتجع بوتيك لم يُتحقَّق منه')
      )
    }

    static async offShelf($order: any, $productId: any, $qty: any, $why: any): Promise<any> {
      $productId = R.int($productId)
      $qty = R.int($qty)
      $why = R.s($why)
      if (R.cmp($qty, 0) <= 0 || R.cmp($productId, 0) <= 0) {
        return null
      }
      await StockLedger.move(
        R.int(R.prop($order, 'business_id')),
        R.prop($order, 'branch_id'),
        R.m([$productId, -R.num($qty)]),
        StockLedger.CORRECTION,
        (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
        R.s(R.prop($order, 'number')) + ' — ' + R.s($why)
      )
    }

    static async onCancel($order: any, $answers: any, $reason: any, $editId: any): Promise<any> {
      let $items: any,
        $item: any,
        $qty: any,
        $sellable: any,
        $damaged: any,
        $parts: any,
        $grossLeft: any,
        $left: any,
        $condition: any,
        $n: any,
        $gross: any,
        $note: any
      $reason = R.s($reason)
      if ($editId != null) $editId = R.int($editId)
      $items = await BoutiqueReturns.settledLines($order)
      if (R.t(R.call($items, 'isEmpty', []))) {
        return null
      }
      await BoutiqueReturns.lockSheets(
        R.call(await R.call($items, 'pluck', ['boutique_settlement_id']), 'all', [])
      )
      L1: for (const [, v1] of R.each($items)) {
        $item = v1
        $qty = R.int(R.prop($item, 'quantity'))
        $sellable = R.int(R.at(R.at($answers, R.prop($item, 'id')), 'sellable') ?? 0)
        $damaged = R.int(R.at(R.at($answers, R.prop($item, 'id')), 'damaged') ?? 0)
        if (
          R.cmp($sellable, 0) < 0 ||
          R.cmp($damaged, 0) < 0 ||
          R.cmp(R.add($sellable, $damaged), $qty) > 0
        ) {
          R.raise(
            ValidationException.withMessages(
              R.m([
                'lines',
                F.__(
                  '«:name»: السليمُ والتالفُ أكثرُ من :qty قطعة في الطلب.',
                  R.m(['name', R.prop($item, 'name')], ['qty', $qty])
                ),
              ])
            )
          )
        }
        $parts = F.array_filter(
          R.m(
            [BoutiqueReturn.SELLABLE, $sellable],
            [BoutiqueReturn.DAMAGED, $damaged],
            [BoutiqueReturn.PENDING, R.num($qty) - R.num($sellable) - R.num($damaged)]
          )
        )
        await BoutiqueReturns.offShelf(
          $order,
          R.int(R.prop($item, 'product_id')),
          R.num($qty) - R.num($sellable),
          F.__('مرتجع بوتيك لم يعد سليمًا')
        )
        $grossLeft = F.round(R.num(R.prop($item, 'total')), 3)
        $left = F.count($parts)
        L2: for (const [k2, v2] of R.each($parts)) {
          $condition = k2
          $n = v2
          $gross =
            ($left = R.num($left) + -1) === 0
              ? $grossLeft
              : F.round(R.num(R.prop($item, 'price')) * R.num($n), 3)
          $grossLeft = F.round(R.num($grossLeft) - R.num($gross), 3)
          $note = await BoutiqueReturns.write(
            $order,
            BoutiqueReturns.snapshot($item),
            $n,
            $gross,
            BoutiqueReturn.CANCEL,
            $condition,
            $reason,
            $editId
          )
          await BoutiqueReturns.settle($note)
        }
      }
    }

    static async onCancelBeforeSheet(
      $order: any,
      $answers: any,
      $leftShop: any,
      $reason: any,
      $editId: any
    ): Promise<any> {
      let $item: any
      $leftShop = R.t($leftShop)
      $reason = R.s($reason)
      if ($editId != null) $editId = R.int($editId)
      L3: for (const [, v3] of R.each(await BoutiqueReturns.askableLines($order))) {
        $item = v3
        await BoutiqueReturns.recordCondition(
          $order,
          $item,
          R.int(R.prop($item, 'quantity')),
          R.arr(R.at($answers, R.prop($item, 'id')) ?? R.l()),
          $leftShop,
          $reason,
          $editId
        )
      }
    }

    static async onDecrease(
      $order: any,
      $line: any,
      $qty: any,
      $gross: any,
      $reason: any,
      $editId: any
    ): Promise<any> {
      let $note: any
      $qty = R.int($qty)
      $gross = R.num($gross)
      $reason = R.s($reason)
      if ($editId != null) $editId = R.int($editId)
      await BoutiqueReturns.lockSheets(R.l(R.at($line, 'settlement_id')))
      await BoutiqueReturns.offShelf(
        $order,
        R.int(R.at($line, 'product_id')),
        $qty,
        F.__('مرتجع بوتيك لم يُستلم بعد')
      )
      $note = await BoutiqueReturns.write(
        $order,
        $line,
        $qty,
        $gross,
        BoutiqueReturn.QUANTITY,
        BoutiqueReturn.PENDING,
        $reason,
        $editId
      )
      await BoutiqueReturns.settle($note)
    }

    static async onDecreaseBeforeSheet(
      $order: any,
      $item: any,
      $returned: any,
      $answer: any,
      $reason: any,
      $editId: any
    ): Promise<any> {
      $returned = R.int($returned)
      $reason = R.s($reason)
      if ($editId != null) $editId = R.int($editId)
      await BoutiqueReturns.recordCondition(
        $order,
        $item,
        $returned,
        R.arr($answer ?? R.l()),
        true,
        $reason,
        $editId
      )
    }

    static async receiveChecked(
      $row: any,
      $sellable: any,
      $damaged: any,
      $lost: any,
      $reason: any,
      $remaining: any = null
    ): Promise<any> {
      $sellable = R.int($sellable)
      $damaged = R.int($damaged)
      $lost = R.int($lost)
      $reason = R.s($reason)
      if ($remaining != null) $remaining = R.int($remaining)
      await DB.transaction(async () => {
        let $locked: any,
          $qty: any,
          $received: any,
          $parts: any,
          $inPlace: any,
          $base: any,
          $condition: any,
          $n: any,
          $fields: any,
          $order: any
        await StockLedger.lockShelves(
          R.int(R.prop($row, 'business_id')),
          F.array_filter(R.l(R.int(R.prop($row, 'product_id'))))
        )
        await R.call(
          R.call(Business.query().whereKey(R.prop($row, 'business_id')), 'lockForUpdate', []),
          'first',
          []
        )
        $locked = await R.call(
          R.call(BoutiquePieceCheck.query().whereKey(R.prop($row, 'id')), 'lockForUpdate', []),
          'firstOrFail',
          []
        )
        $qty = R.int(R.prop($locked, 'quantity'))
        if (
          !R.same(R.prop($locked, 'condition'), BoutiquePieceCheck.UNVERIFIED) ||
          !R.same($qty, $remaining ?? $qty)
        ) {
          R.raise(new SettlementRefused(F.__('حالُ هذه القطع سُجّل قبل لحظة — افتح الطلب من جديد.')))
        }
        $received = R.add(R.add($sellable, $damaged), $lost)
        if (
          R.cmp($sellable, 0) < 0 ||
          R.cmp($damaged, 0) < 0 ||
          R.cmp($lost, 0) < 0 ||
          R.cmp($received, 1) < 0 ||
          R.cmp($received, $qty) > 0
        ) {
          R.raise(
            ValidationException.withMessages(
              R.m([
                'pieces',
                F.__(
                  '«:name»: السليمُ والتالفُ وما لم يعد معًا من قطعة إلى :qty.',
                  R.m(['name', R.prop($locked, 'name')], ['qty', $qty])
                ),
              ])
            )
          )
        }
        $parts = F.array_filter(
          R.m(
            [BoutiquePieceCheck.SELLABLE, $sellable],
            [BoutiquePieceCheck.DAMAGED, $damaged],
            [BoutiquePieceCheck.LOST, $lost]
          )
        )
        $inPlace = R.same($received, $qty)
        $base = R.call(
          R.call(F.collect(R.call($locked, 'getAttributes', [])), 'except', [
            R.l(
              'id',
              'created_at',
              'updated_at',
              'quantity',
              'condition',
              'condition_at',
              'split_from_id',
              'reason',
              'user_id'
            ),
          ]),
          'all',
          []
        )
        L5: for (const [k5, v5] of R.each($parts)) {
          $condition = k5
          $n = v5
          $fields = R.m(['quantity', $n], ['condition', $condition], ['condition_at', F.now()])
          if (R.t($inPlace)) {
            await R.call($locked, 'update', [$fields])
            $inPlace = false
            continue L5
          }
          await BoutiquePieceCheck.query().create(
            R.add(
              R.add(
                $fields,
                R.m(
                  ['split_from_id', R.prop($locked, 'id')],
                  ['reason', F.mb_substr($reason, 0, 255)],
                  ['user_id', (await PosCashier.id()) ?? R.call(F.auth(), 'id', [])]
                )
              ),
              $base
            )
          )
        }
        if (R.cmp($received, $qty) < 0) {
          await R.call($locked, 'update', [R.m(['quantity', R.num($qty) - R.num($received)])])
        }
        $order = await Order.query().find(R.prop($locked, 'order_id'))
        if (R.cmp($sellable, 0) > 0 && R.t($order) && R.t(R.prop($locked, 'product_id'))) {
          await StockLedger.move(
            R.int(R.prop($order, 'business_id')),
            R.prop($order, 'branch_id'),
            R.m([R.int(R.prop($locked, 'product_id')), $sellable]),
            StockLedger.CORRECTION,
            (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
            R.s(R.prop($order, 'number')) + ' — ' + R.s(F.__('استُلمت قطعة البوتيك سليمة'))
          )
        }
      })
    }

    static async recordCondition(
      $order: any,
      $item: any,
      $qty: any,
      $a: any,
      $leftShop: any,
      $reason: any,
      $editId: any
    ): Promise<any> {
      let $damaged: any, $lost: any, $sellable: any, $parts: any, $condition: any, $n: any
      $qty = R.int($qty)
      $leftShop = R.t($leftShop)
      $reason = R.s($reason)
      if ($editId != null) $editId = R.int($editId)
      $damaged = R.int(R.at($a, 'damaged') ?? 0)
      $lost = R.int(R.at($a, 'lost') ?? 0)
      $sellable = F.array_key_exists('sellable', $a)
        ? R.int(R.at($a, 'sellable'))
        : R.t($leftShop)
          ? 0
          : R.num($qty) - R.num($damaged) - R.num($lost)
      if (
        R.cmp($sellable, 0) < 0 ||
        R.cmp($damaged, 0) < 0 ||
        R.cmp($lost, 0) < 0 ||
        R.cmp(R.add(R.add($sellable, $damaged), $lost), $qty) > 0
      ) {
        R.raise(
          ValidationException.withMessages(
            R.m([
              'lines',
              F.__(
                '«:name»: السليمُ والتالفُ وما لم يعد أكثرُ من :qty قطعة في الطلب.',
                R.m(['name', R.prop($item, 'name')], ['qty', $qty])
              ),
            ])
          )
        )
      }
      $parts = F.array_filter(
        R.m(
          [BoutiquePieceCheck.DAMAGED, $damaged],
          [BoutiquePieceCheck.LOST, $lost],
          [
            BoutiquePieceCheck.UNVERIFIED,
            R.num($qty) - R.num($sellable) - R.num($damaged) - R.num($lost),
          ]
        )
      )
      L6: for (const [k6, v6] of R.each($parts)) {
        $condition = k6
        $n = v6
        await BoutiqueReturns.offShelf(
          $order,
          R.int(R.prop($item, 'product_id')),
          $n,
          BoutiqueReturns.checkWhy($condition)
        )
        await BoutiquePieceCheck.query().create(
          R.m(
            ['business_id', R.prop($order, 'business_id')],
            ['boutique_id', R.prop($item, 'boutique_id')],
            ['order_id', R.prop($order, 'id')],
            ['order_item_id', R.prop($item, 'id')],
            ['order_edit_id', $editId],
            ['branch_id', R.prop($order, 'branch_id')],
            ['product_id', R.prop($item, 'product_id')],
            ['name', R.s(R.prop($item, 'name'))],
            ['quantity', $n],
            ['condition', $condition],
            ['condition_at', R.same($condition, BoutiquePieceCheck.UNVERIFIED) ? null : F.now()],
            ['reason', F.mb_substr($reason, 0, 255)],
            ['user_id', (await PosCashier.id()) ?? R.call(F.auth(), 'id', [])]
          )
        )
      }
    }

    static async returnsItself($order: any, $item: any): Promise<any> {
      let $product: any, $variant: any
      if (!R.t(R.prop($item, 'product_id')) || R.t(R.call($item, 'isCustom', []))) {
        return false
      }
      $product = await R.call(
        Product.query().where('business_id', R.prop($order, 'business_id')),
        'find',
        [R.prop($item, 'product_id')]
      )
      if (!R.t($product)) {
        return false
      }
      $variant = R.t(R.prop($item, 'variant_id'))
        ? await R.call(ProductVariant.query().withTrashed(), 'find', [R.prop($item, 'variant_id')])
        : null
      return R.call(await Recipe.forLine($product, $variant), 'isEmpty', [])
    }

    static async settledLines($order: any): Promise<any> {
      return await R.call(
        R.call(
          R.call(
            R.call(OrderItem.query().where('order_id', R.prop($order, 'id')), 'whereNotNull', [
              'boutique_id',
            ]),
            'whereNotNull',
            ['boutique_settlement_id']
          ),
          'orderBy',
          ['id']
        ),
        'get',
        []
      )
    }

    static async uncheckedOf($order: any): Promise<any> {
      return await R.call(
        R.call(
          R.call(
            R.call(
              BoutiquePieceCheck.query().where('business_id', R.prop($order, 'business_id')),
              'where',
              ['order_id', R.prop($order, 'id')]
            ),
            'where',
            ['condition', BoutiquePieceCheck.UNVERIFIED]
          ),
          'orderBy',
          ['id']
        ),
        'get',
        []
      )
    }

    static async unsettledLines($order: any): Promise<any> {
      return await R.call(
        R.call(
          R.call(
            R.call(OrderItem.query().where('order_id', R.prop($order, 'id')), 'whereNotNull', [
              'boutique_id',
            ]),
            'whereNull',
            ['boutique_settlement_id']
          ),
          'orderBy',
          ['id']
        ),
        'get',
        []
      )
    }
  }
)
