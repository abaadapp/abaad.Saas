// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { Customer } from './Customer.js'
import { CustomerPurchases } from './CustomerPurchases.js'
import { ListFilters } from './ListFilters.js'
import { CustomerPhone } from './CustomerPhone.js'
import { Sort } from './Sort.js'
import { R, F } from '../../render/runtime.js'

export class CustomersList {
  static fqcn = 'App\\Support\\Lists\\CustomersList'
  static get SORTS(): any {
    return R.once(this, 'SORTS', () =>
      R.m(
        ['name', 'name'],
        ['orders', 'purchases_count'],
        ['total_spent', 'purchases_total'],
        ['last_order', 'last_purchase_at'],
        ['points', 'points']
      )
    )
  }

  static async filtered($request: any): Promise<any> {
    let $bid: any, $q: any
    $bid = R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid())
    $q = CustomerPurchases.apply(Customer.query().where('business_id', $bid))
    ListFilters.customers($q, $request)
    if (R.s(R.call($request, 'query', ['missing'])) === 'phone') {
      R.call($q, 'whereIntegerInRaw', ['customers.id', await CustomerPhone.reviewIds(R.int($bid))])
    }
    return $q
  }

  static async query($request: any): Promise<any> {
    let $q: any
    $q = await CustomersList.filtered($request)
    await Sort.apply($q, $request, CustomersList.SORTS, ($w: any): any =>
      R.call($w, 'orderByDesc', ['id'])
    )
    R.call($q, 'orderByDesc', ['id'])
    return $q
  }
}
R.register(CustomersList)
