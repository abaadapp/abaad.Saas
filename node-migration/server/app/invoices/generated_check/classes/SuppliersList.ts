// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { Search } from './Search.js'
import { InMemory } from './InMemory.js'
import { R, F } from '../../render/runtime.js'

export class SuppliersList {
  static fqcn = 'App\\Support\\Lists\\SuppliersList'

  static async rows($request: any, $all: any = null): Promise<any> {
    let $rows: any
    $rows = await InMemory.search(
      $all ?? (await Demo.suppliers()),
      Search.term($request),
      ($s: any): any =>
        F.implode(
          ' ',
          R.l(
            R.at($s, 'name'),
            R.at($s, 'name_en') ?? '',
            R.at($s, 'phone') ?? '',
            R.at($s, 'email') ?? '',
            R.at($s, 'contact') ?? ''
          )
        )
    )
    return InMemory.sort(
      $rows,
      $request,
      R.m(
        ['name', ($s: any): any => R.at($s, 'label') ?? R.at($s, 'name')],
        ['orders_count', ($s: any): any => R.at($s, 'orders_count')]
      )
    )
  }
}
R.register(SuppliersList)
