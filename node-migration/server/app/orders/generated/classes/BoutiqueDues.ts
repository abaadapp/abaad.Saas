// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { StockLedger } from '../../../invoices/generated/classes/StockLedger.js'
import { PosCashier } from '../../../invoices/generated/classes/PosCashier.js'
import { Ledger } from './Ledger.js'
import { BoutiqueComponentDue } from '../../../invoices/generated/classes/BoutiqueComponentDue.js'
import { R, F, DB, ValidationException } from '../../render/runtime.js'
import { BoutiqueDues as Base } from '../../../invoices/generated/classes/BoutiqueDues.js'
import { extend } from '../../render/extend.js'

export const BoutiqueDues: any = extend(
  Base,
  class extends (Base as any) {
    static get LOST(): any {
      return R.once(this, 'LOST', () => 'lost')
    }
    static get DAMAGED(): any {
      return R.once(this, 'DAMAGED', () => 'damaged')
    }
    static get UNVERIFIED(): any {
      return R.once(this, 'UNVERIFIED', () => 'unverified')
    }
    static async cancel($order: any, $reason: any = null, $pieces: any = null): Promise<any> {
      let $rows: any,
        $row: any,
        $qty: any,
        _t1: any,
        $back: any,
        $lost: any,
        $damaged: any,
        $open: any,
        $states: any,
        $key: any,
        $state: any,
        $n: any
      if ($reason != null) $reason = R.s($reason)
      $rows = await R.call(
        R.call(
          R.call(
            R.call(BoutiqueDues.live(), 'where', ['order_id', R.prop($order, 'id')]),
            'lockForUpdate',
            []
          ),
          'orderBy',
          ['id']
        ),
        'get',
        []
      )
      L1: for (const [, v1] of R.each($rows)) {
        $row = v1
        $qty = R.int(F.round(R.num(R.prop($row, 'quantity'))))
        ;((_t1 =
          $pieces === true
            ? R.l($qty, 0, 0)
            : $pieces === false
              ? R.l(0, $qty, 0)
              : F.is_array($pieces)
                ? R.l(
                    R.int(R.at(R.at($pieces, R.prop($row, 'id')), 'returned') ?? 0),
                    R.int(R.at(R.at($pieces, R.prop($row, 'id')), 'lost') ?? 0),
                    R.int(R.at(R.at($pieces, R.prop($row, 'id')), 'damaged') ?? 0)
                  )
                : R.l(0, 0, 0)),
          ($back = R.at(_t1, 0)),
          ($lost = R.at(_t1, 1)),
          ($damaged = R.at(_t1, 2)),
          _t1)
        if (
          R.cmp($back, 0) < 0 ||
          R.cmp($lost, 0) < 0 ||
          R.cmp($damaged, 0) < 0 ||
          R.cmp(R.add(R.add($back, $lost), $damaged), $qty) > 0
        ) {
          R.raise(
            ValidationException.withMessages(
              R.m([
                'pieces',
                F.__(
                  '«:name»: ما عاد وما تلف وما لم يعد أكثرُ من :qty قطعة في الطلب.',
                  R.m(['name', R.prop($row, 'product_name')], ['qty', $qty])
                ),
              ])
            )
          )
        }
        $open = R.num($qty) - R.num($back) - R.num($lost) - R.num($damaged)
        $states = F.array_filter(
          R.m(
            [BoutiqueDues.LOST, $lost],
            [BoutiqueDues.DAMAGED, $damaged],
            [BoutiqueDues.UNVERIFIED, $open]
          )
        )
        if (R.same($back, $qty)) {
          await BoutiqueDues.undo($row, $reason)
          continue L1
        }
        if ($back === 0 && F.count($states) === 1) {
          await BoutiqueDues.keep($order, $row, F.array_key_first($states), true)
          continue L1
        }
        $key = R.s(R.prop($row, 'live_key'))
        await BoutiqueDues.undo($row, $reason)
        L2: for (const [k2, v2] of R.each($states)) {
          $state = k2
          $n = v2
          await BoutiqueDues.keep(
            $order,
            await BoutiqueDues.part($row, $key, $n, $state),
            $state,
            true
          )
        }
      }
    }

    static async confirm($order: any, $rowIds: any, $state: any): Promise<any> {
      $state = R.s($state)
      F.abort_unless(F.in_array($state, R.l(BoutiqueDues.LOST, BoutiqueDues.DAMAGED), true), 422)
      await R.call(
        R.call(
          R.call(
            R.call(BoutiqueDues.live(), 'where', ['order_id', R.prop($order, 'id')]),
            'whereIn',
            ['id', $rowIds]
          ),
          'where',
          ['kept_state', BoutiqueDues.UNVERIFIED]
        ),
        'update',
        [R.m(['kept_state', $state], ['kept_reason', BoutiqueDues.why($state)])]
      )
    }

    static async keep($order: any, $row: any, $state: any, $offShelf: any): Promise<any> {
      $state = R.s($state)
      $offShelf = R.t($offShelf)
      await R.call($row, 'update', [
        R.m(['kept_state', $state], ['kept_reason', BoutiqueDues.why($state)]),
      ])
      if (R.t($offShelf)) {
        await StockLedger.move(
          R.int(R.prop($order, 'business_id')),
          R.prop($order, 'branch_id'),
          R.m([
            R.int(R.prop($row, 'product_id')),
            -R.int(F.round(R.num(R.prop($row, 'quantity')))),
          ]),
          StockLedger.CORRECTION,
          (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
          R.prop($order, 'number')
        )
      }
      if (R.num(R.prop($row, 'amount')) > 0) {
        await Ledger.post(
          R.int(R.prop($order, 'business_id')),
          R.s(F.__('قطعة بوتيك لم تعد بعد الإلغاء — فاتورة ')) + R.s(R.prop($order, 'number')),
          R.l(
            R.m(
              ['account', 'other_expenses'],
              ['debit', R.num(R.prop($row, 'amount'))],
              ['memo', R.prop($row, 'product_name')]
            ),
            R.m(['account', 'boutique_payable'], ['credit', R.num(R.prop($row, 'amount'))])
          ),
          F.now(),
          BoutiqueDues.SOURCE,
          R.prop($order, 'branch_id'),
          (await PosCashier.id()) ?? R.call(F.auth(), 'id', []),
          $row
        )
      }
    }

    static async part($from: any, $liveKey: any, $pieces: any, $state: any): Promise<any> {
      let $key: any
      $liveKey = R.s($liveKey)
      $pieces = R.int($pieces)
      $state = R.s($state)
      $key =
        R.s(F.preg_replace('/:(lost|damaged|unverified)\\d+$/', '', $liveKey)) +
        ':' +
        R.s($state) +
        R.s(R.prop($from, 'id'))
      return await BoutiqueComponentDue.query().create(
        R.m(
          ['business_id', R.prop($from, 'business_id')],
          ['order_id', R.prop($from, 'order_id')],
          ['order_item_id', R.prop($from, 'order_item_id')],
          ['order_item_addon_id', R.prop($from, 'order_item_addon_id')],
          ['boutique_id', R.prop($from, 'boutique_id')],
          ['boutique_name', R.prop($from, 'boutique_name')],
          ['source', R.prop($from, 'source')],
          ['recipe_item_id', R.prop($from, 'recipe_item_id')],
          ['addon_id', R.prop($from, 'addon_id')],
          ['product_id', R.prop($from, 'product_id')],
          ['product_name', R.prop($from, 'product_name')],
          ['unit_price', R.prop($from, 'unit_price')],
          ['unit_quantity', R.prop($from, 'unit_quantity')],
          ['quantity', $pieces],
          ['amount', F.round(R.num(R.prop($from, 'unit_price')) * R.num($pieces), 3)],
          ['kind', BoutiqueComponentDue.DUE],
          ['waits', R.t(R.prop($from, 'waits'))],
          ['live_key', $key],
          ['user_id', R.call(F.auth(), 'id', [])],
          ['occurred_at', F.now()],
          [
            'period_at',
            R.prop($from, 'boutique_settlement_id') != null ? F.now() : R.prop($from, 'period_at'),
          ]
        )
      )
    }

    static async piecesOf($order: any): Promise<any> {
      return R.call(
        R.call(
          R.call(
            await R.call(
              R.call(
                R.call(BoutiqueDues.live(), 'where', ['order_id', R.prop($order, 'id')]),
                'orderBy',
                ['id']
              ),
              'get',
              []
            ),
            'map',
            [
              ($r: any): any =>
                R.m(
                  ['id', R.int(R.prop($r, 'id'))],
                  ['product', R.prop($r, 'product_name')],
                  ['boutique', R.prop($r, 'boutique_name')],
                  ['quantity', R.int(F.round(R.num(R.prop($r, 'quantity'))))],
                  ['unit_price', R.num(R.prop($r, 'unit_price'))],
                  ['source', R.prop($r, 'source')],
                  ['state', R.prop($r, 'kept_state')]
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

    static async reachableFor($order: any): Promise<any> {
      return (
        R.t(await BoutiqueDues.active(R.int(R.prop($order, 'business_id')))) ||
        R.t(
          await R.call(
            R.call(
              BoutiqueComponentDue.query().where('business_id', R.prop($order, 'business_id')),
              'where',
              ['order_id', R.prop($order, 'id')]
            ),
            'exists',
            []
          )
        )
      )
    }

    static async returned($order: any, $reason: any, $pieces: any = null): Promise<any> {
      $reason = R.s($reason)
      await DB.transaction(async () => {
        let $rows: any, $shelf: any, $row: any, $qty: any, $back: any, $key: any, $state: any
        await StockLedger.lockShelves(
          R.int(R.prop($order, 'business_id')),
          R.call(
            await R.call(
              R.call(
                R.call(BoutiqueDues.live(), 'where', ['order_id', R.prop($order, 'id')]),
                'whereNotNull',
                ['kept_reason']
              ),
              'pluck',
              ['product_id']
            ),
            'all',
            []
          )
        )
        $rows = await R.call(
          R.call(
            R.call(
              R.call(
                R.call(BoutiqueDues.live(), 'where', ['order_id', R.prop($order, 'id')]),
                'whereNotNull',
                ['kept_reason']
              ),
              'lockForUpdate',
              []
            ),
            'orderBy',
            ['id']
          ),
          'get',
          []
        )
        $shelf = R.l()
        L13: for (const [, v13] of R.each($rows)) {
          $row = v13
          $qty = R.int(F.round(R.num(R.prop($row, 'quantity'))))
          $back = $pieces == null ? $qty : R.int(R.at($pieces, R.prop($row, 'id')) ?? 0)
          if (R.cmp($back, 0) <= 0) {
            continue L13
          }
          if (R.cmp($back, $qty) > 0) {
            R.raise(
              ValidationException.withMessages(
                R.m([
                  'pieces',
                  F.__(
                    '«:name»: ما عاد أكثرُ من :qty قطعة بقيت للبوتيك.',
                    R.m(['name', R.prop($row, 'product_name')], ['qty', $qty])
                  ),
                ])
              )
            )
          }
          $shelf = R.put(
            $shelf,
            [R.int(R.prop($row, 'product_id'))],
            R.cp(R.add(R.at($shelf, R.int(R.prop($row, 'product_id'))) ?? 0, $back))
          )
          $key = R.s(R.prop($row, 'live_key'))
          $state = R.prop($row, 'kept_state') ?? BoutiqueDues.UNVERIFIED
          await BoutiqueDues.undo($row, $reason)
          if (R.cmp($qty, $back) > 0) {
            await BoutiqueDues.keep(
              $order,
              await BoutiqueDues.part($row, $key, R.num($qty) - R.num($back), $state),
              $state,
              false
            )
          }
        }
        await StockLedger.move(
          R.int(R.prop($order, 'business_id')),
          R.prop($order, 'branch_id'),
          R.cp($shelf),
          StockLedger.CORRECTION,
          (await PosCashier.name()) ?? R.prop(R.call(F.auth(), 'user', []), 'name'),
          R.prop($order, 'number')
        )
      })
    }

    static why($state: any): any {
      let _t1: any
      $state = R.s($state)
      return (
        (_t1 = $state),
        R.same(_t1, BoutiqueDues.LOST)
          ? F.__('أُلغي الطلب ولم تعد القطعة إلى الرفّ')
          : R.same(_t1, BoutiqueDues.DAMAGED)
            ? F.__('أُلغي الطلب وعادت القطعة تالفة — لا تدخل الرفّ')
            : F.__('أُلغي الطلب ولم يُؤكَّد رجوعُ القطعة إلى الرفّ')
      )
    }
  }
)
