// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { BankAccount } from './BankAccount.js'
import { R, F } from '../../render/runtime.js'

export class SupplierPayments {
  static fqcn = 'App\\Support\\SupplierPayments'

  static async banksByLeaf($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return R.call(
      await R.call(
        await R.call(
          R.call(BankAccount.query().where('business_id', $businessId), 'whereNotNull', [
            'account_id',
          ]),
          'get',
          []
        ),
        'mapWithKeys',
        [
          async ($a: any) =>
            R.m([R.int(R.prop($a, 'account_id')), await R.call($a, 'displayName', [])]),
        ]
      ),
      'all',
      []
    )
  }

  static async fromLabel($entry: any, $banks: any): Promise<any> {
    let $credit: any
    $credit = await R.call(await R.prop($entry, 'lines'), 'first', [
      ($l: any): any => R.num(R.prop($l, 'credit')) > 0,
    ])
    if (!R.t($credit)) {
      return null
    }
    return (
      R.at($banks, R.int(R.prop($credit, 'account_id'))) ??
      (R.prop(await R.prop($credit, 'account'), 'system_key') === 'cash'
        ? F.__('الصندوق')
        : R.prop(await R.prop($credit, 'account'), 'name'))
    )
  }
}
R.register(SupplierPayments)
