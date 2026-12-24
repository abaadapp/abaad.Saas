// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { PointTransaction } from './PointTransaction.js'
import { R, F } from '../../render/runtime.js'
import { EarnedPointsOnReturn as Base } from '../../../invoices/generated/classes/EarnedPointsOnReturn.js'
import { extend } from '../../render/extend.js'

export const EarnedPointsOnReturn: any = extend(
  Base,
  class extends (Base as any) {
    static async dueOf($order: any): Promise<any> {
      let $l: any
      $l = await EarnedPointsOnReturn.ledger($order)
      return R.add(R.at($l, 'reversed'), R.at($l, 'shortfall'))
    }

    static async ledger($order: any): Promise<any> {
      let $rows: any, $reversed: any, $shortfall: any, $first: any, $earned: any
      $rows = R.call(PointTransaction.query().where('order_id', R.prop($order, 'id')), 'where', [
        'source_key',
        'like',
        'cinv:%:earned:cn:%',
      ])
      $reversed = -R.int(
        await R.call(
          R.call(R.clone($rows), 'where', ['source_key', 'not like', '%:short']),
          'sum',
          ['points']
        )
      )
      $shortfall = R.int(
        await R.call(R.call(R.clone($rows), 'where', ['source_key', 'like', '%:short']), 'sum', [
          'shortfall',
        ])
      )
      $first = await R.call(
        R.call(
          R.call(
            R.call(PointTransaction.query().where('order_id', R.prop($order, 'id')), 'where', [
              'type',
              'earn',
            ]),
            'whereNull',
            ['source_key']
          ),
          'orderBy',
          ['id']
        ),
        'value',
        ['points']
      )
      $earned = R.int(R.prop($order, 'points_earned'))
      return R.m(
        ['original', R.int($first ?? $earned)],
        ['earned', $earned],
        ['reversed', $reversed],
        ['shortfall', $shortfall],
        ['remaining', F.max(0, R.num($earned) - R.num($reversed) - R.num($shortfall))]
      )
    }
  }
)
