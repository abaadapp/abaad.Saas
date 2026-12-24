// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { JournalEntry } from '../../../invoices/generated/classes/JournalEntry.js'
import { OrderItem } from './OrderItem.js'
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { AccountingPolicies } from '../../../invoices/generated/classes/AccountingPolicies.js'
import { Boutique } from '../../../invoices/generated/classes/Boutique.js'
import { BoutiqueMoney } from '../../../invoices/generated/classes/BoutiqueMoney.js'
import { Ledger } from './Ledger.js'
import { R, F } from '../../render/runtime.js'
import { BoutiqueSaleAccrual as Base } from '../../../invoices/generated/classes/BoutiqueSaleAccrual.js'
import { extend } from '../../render/extend.js'

export const BoutiqueSaleAccrual: any = extend(
  Base,
  class extends (Base as any) {
    static async accrue($order: any, $at: any): Promise<any> {
      let $items: any,
        $bid: any,
        $since: any,
        $boutiques: any,
        $item: any,
        $decision: any,
        $account: any,
        $net: any,
        $amount: any,
        $marked: any,
        $entry: any
      $items = await R.call(
        R.call(
          R.call(
            R.call(
              R.call(OrderItem.query().where('order_id', R.prop($order, 'id')), 'whereNotNull', [
                'boutique_id',
              ]),
              'whereNull',
              ['boutique_settlement_id']
            ),
            'whereNull',
            ['boutique_accrual_entry_id']
          ),
          'orderBy',
          ['id']
        ),
        'get',
        []
      )
      if (R.t(R.call($items, 'isEmpty', []))) {
        return null
      }
      $bid = R.int(R.prop($order, 'business_id'))
      $since = await AccountingPolicies.since($bid, BoutiqueSwitches.SALE_ACCRUAL)
      if ($since == null) {
        return null
      }
      $boutiques = R.call(
        await R.call(
          R.call(Boutique.query().where('business_id', $bid), 'whereIn', [
            'id',
            R.call(await R.call($items, 'pluck', ['boutique_id']), 'unique', []),
          ]),
          'get',
          [R.l('id', 'accrual_class', 'sold_in_name')]
        ),
        'keyBy',
        ['id']
      )
      await BoutiqueMoney.preloadNetted($items, $bid)
      L1: for (const [, v1] of R.each($items)) {
        $item = v1
        if (
          R.prop($item, 'created_at') != null &&
          R.t(R.call(R.prop($item, 'created_at'), 'lt', [$since]))
        ) {
          continue L1
        }
        $decision = await BoutiqueSaleAccrual.decide(
          await R.call($boutiques, 'get', [R.prop($item, 'boutique_id')]),
          $at
        )
        if ($decision == null) {
          continue L1
        }
        $account = R.at($decision, 'account')
        $net = R.at(BoutiqueMoney.item($item), 'net')
        if (R.cmp($net, 0) <= 0) {
          continue L1
        }
        $amount = R.div(R.num($net), 1000)
        $marked = await R.call(
          R.call(
            R.call(OrderItem.query().whereKey(R.prop($item, 'id')), 'whereNull', [
              'boutique_settlement_id',
            ]),
            'whereNull',
            ['boutique_accrual_entry_id']
          ),
          'update',
          [R.m(['boutique_accrued', $amount], ['boutique_accrual_class', R.at($decision, 'class')])]
        )
        if ($marked !== 1) {
          continue L1
        }
        $entry = await Ledger.post(
          $bid,
          R.s(F.__('حصة بوتيك يوم البيع — فاتورة ')) + R.s(R.prop($order, 'number')),
          R.l(
            R.m(
              ['account', $account],
              ['debit', $amount],
              [
                'memo',
                R.s(R.prop($item, 'name')) + R.s(BoutiqueSaleAccrual.tag(R.prop($item, 'id'))),
              ]
            ),
            R.m(['account', 'boutique_payable'], ['credit', $amount])
          ),
          $at,
          BoutiqueSaleAccrual.SOURCE,
          R.prop($order, 'branch_id'),
          R.prop($order, 'user_id'),
          $order
        )
        await R.call(OrderItem.query().whereKey(R.prop($item, 'id')), 'update', [
          R.m(['boutique_accrual_entry_id', R.prop($entry, 'id')]),
        ])
      }
    }

    static async release($item: any, $userId: any = null, $reason: any = null): Promise<any> {
      let $fresh: any, $entry: any
      if ($userId != null) $userId = R.int($userId)
      if ($reason != null) $reason = R.s($reason)
      $fresh = await R.call(R.call(OrderItem.query(), 'whereKey', [R.prop($item, 'id')]), 'first', [
        R.l(
          'id',
          'order_id',
          'boutique_settlement_id',
          'boutique_accrual_entry_id',
          'boutique_accrued'
        ),
      ])
      if (
        $fresh == null ||
        R.prop($fresh, 'boutique_accrued') == null ||
        R.prop($fresh, 'boutique_settlement_id') != null
      ) {
        return null
      }
      if (
        R.prop($fresh, 'boutique_accrual_entry_id') != null &&
        R.t(($entry = await JournalEntry.query().find(R.prop($fresh, 'boutique_accrual_entry_id'))))
      ) {
        await Ledger.reverse($entry, null, $userId, $reason)
      }
      await R.call(
        R.call(OrderItem.query().whereKey(R.prop($item, 'id')), 'whereNull', [
          'boutique_settlement_id',
        ]),
        'update',
        [
          R.m(
            ['boutique_accrued', null],
            ['boutique_accrual_entry_id', null],
            ['boutique_accrual_class', null]
          ),
        ]
      )
    }

    static async releaseOrder($order: any, $userId: any = null, $reason: any = null): Promise<any> {
      if ($userId != null) $userId = R.int($userId)
      if ($reason != null) $reason = R.s($reason)
      await R.call(
        await R.call(
          R.call(
            R.call(
              R.call(OrderItem.query().where('order_id', R.prop($order, 'id')), 'whereNotNull', [
                'boutique_accrued',
              ]),
              'whereNull',
              ['boutique_settlement_id']
            ),
            'orderBy',
            ['id']
          ),
          'get',
          []
        ),
        'each',
        [async ($item: any) => await BoutiqueSaleAccrual.release($item, $userId, $reason)]
      )
    }
  }
)
