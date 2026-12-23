// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SupplierInvoices } from './SupplierInvoices.js'
import { SupplierInvoice } from './SupplierInvoice.js'
import { R, F } from '../../runtime/index.js'

export class SaudPurchases {
  static fqcn = 'App\\Support\\SaudPurchases'

  static allowed($businessId: any): any {
    let $list: any
    $businessId = R.int($businessId)
    $list = F.array_map(
      'intval',
      R.arr(F.config('storefront.saud_purchases_expense_link_businesses', R.l()))
    )
    return F.in_array($businessId, $list, true)
  }

  static async totals($businessId: any, $period: any): Promise<any> {
    let $q: any, $total: any, $paid: any, $outstanding: any
    $businessId = R.int($businessId)
    $q = R.call($period, 'bound', [
      R.call(
        R.call(SupplierInvoice.query().where('business_id', $businessId), 'where', [
          'approval_status',
          SupplierInvoices.APPROVED,
        ]),
        'whereNotNull',
        ['approved_at']
      ),
      'issued_at',
      true,
    ])
    $total = F.round(R.num(await R.call(R.clone($q), 'sum', ['total'])), 3)
    $paid = F.round(R.num(await R.call(R.clone($q), 'sum', ['paid'])), 3)
    $outstanding = F.round(
      R.num(
        await R.call(
          R.call(R.clone($q), 'selectRaw', [
            'COALESCE(SUM(CASE WHEN total > paid THEN total - paid ELSE 0 END), 0) as o',
          ]),
          'value',
          ['o']
        )
      ),
      3
    )
    return R.m(
      ['count', await R.call(R.clone($q), 'count', [])],
      ['total', $total],
      ['paid', $paid],
      ['outstanding', $outstanding]
    )
  }
}
R.register(SaudPurchases)
