// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { JournalEntry } from '../../../invoices/generated/classes/JournalEntry.js'
import { OrderItem } from './OrderItem.js'
import { Ledger } from './Ledger.js'
import { R } from '../../render/runtime.js'
import { BoutiqueSaleAccrual as Base } from '../../../invoices/generated/classes/BoutiqueSaleAccrual.js'
import { extend } from '../../render/extend.js'

export const BoutiqueSaleAccrual: any = extend(
  Base,
  class extends (Base as any) {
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
