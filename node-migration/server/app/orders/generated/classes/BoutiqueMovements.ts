// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Baisa } from '../../../invoices/generated/classes/Baisa.js'
import { BoutiqueMoney } from '../../../invoices/generated/classes/BoutiqueMoney.js'
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { R, F, DB } from '../../render/runtime.js'

export class BoutiqueMovements {
  static fqcn = 'App\\Support\\BoutiqueMovements'

  static baisa($x: any): any {
    return R.int(F.round(R.num($x) * 1000))
  }

  static async changed($item: any, $totalAfter: any): Promise<any> {
    $totalAfter = R.num($totalAfter)
    if (
      R.prop($item, 'boutique_id') == null ||
      R.prop($item, 'boutique_settlement_id') != null ||
      !R.t(
        await BoutiqueMovements.writesCash(
          R.int(
            await R.call(
              R.call(DB.table('orders'), 'where', ['id', R.prop($item, 'order_id')]),
              'value',
              ['business_id']
            )
          )
        )
      )
    ) {
      return R.l()
    }
    return R.m(
      ['boutique_id', R.int(R.prop($item, 'boutique_id'))],
      ['boutique_item_id', R.int(R.prop($item, 'id'))],
      [
        'boutique_share',
        BoutiqueMovements.money(
          R.num(BoutiqueMovements.net($item, $totalAfter)) -
            R.num(BoutiqueMovements.net($item, R.num(R.prop($item, 'total'))))
        ),
      ]
    )
  }

  static money($baisa: any): any {
    $baisa = R.int($baisa)
    return R.add(Baisa.toMoney($baisa), 0)
  }

  static net($item: any, $total: any): any {
    let $agreed: any
    $total = R.num($total)
    $agreed =
      R.prop($item, 'boutique_agreed_price') == null || R.num(R.prop($item, 'price')) <= 0
        ? null
        : BoutiqueMoney.gross(
            F.round(R.div(R.num($total), R.num(R.prop($item, 'price')))),
            R.num(R.prop($item, 'boutique_agreed_price'))
          )
    return R.at(
      BoutiqueMoney.split(
        BoutiqueMovements.baisa($total),
        BoutiqueMoney.rate(R.prop($item, 'boutique_rate')),
        BoutiqueMoney.rate(R.prop($item, 'boutique_vat_rate') ?? 0),
        $agreed
      ),
      'net'
    )
  }

  static async writesCash($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await BoutiqueSwitches.on($businessId, BoutiqueSwitches.CASH_ROWS)
  }
}
R.register(BoutiqueMovements)
