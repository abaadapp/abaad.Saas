// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { Search } from './Search.js'
import { InMemory } from './InMemory.js'
import { R, F } from '../../render/runtime.js'

export class InventoryList {
  static fqcn = 'App\\Support\\Lists\\InventoryList'
  static get SORTS(): any {
    return R.once(this, 'SORTS', () => R.l('name', 'qty', 'cost', 'value'))
  }
  static get STATUSES(): any {
    return R.once(this, 'STATUSES', () => R.l('متوفر', 'منخفض', 'نفد المخزون'))
  }

  static async rows($request: any, $all: any = null): Promise<any> {
    let $rows: any, $status: any
    $rows = await InMemory.search(
      $all ?? (await Demo.inventory()),
      Search.term($request),
      ($i: any): any =>
        R.s(R.at($i, 'name')) + ' ' + R.s(R.at($i, 'name_en') ?? '') + ' ' + R.s(R.at($i, 'sku'))
    )
    if (R.t(($status = InventoryList.status($request)))) {
      $rows = F.array_values(
        F.array_filter($rows, ($i: any): any => R.same(R.at($i, 'status'), $status))
      )
    }
    return InMemory.sort(
      $rows,
      $request,
      F.array_combine(
        InventoryList.SORTS,
        R.l(
          ($i: any): any => R.at($i, 'name'),
          ($i: any): any => R.at($i, 'qty'),
          ($i: any): any => R.at($i, 'cost'),
          ($i: any): any => R.at($i, 'value')
        )
      )
    )
  }

  static status($request: any): any {
    let $stock: any
    $stock = R.s(R.call($request, 'query', ['stock', '']))
    return F.in_array($stock, InventoryList.STATUSES, true) ? $stock : null
  }
}
R.register(InventoryList)
