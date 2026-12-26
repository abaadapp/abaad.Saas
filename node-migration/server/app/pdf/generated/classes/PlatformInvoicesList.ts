// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { Search } from './Search.js'
import { InMemory } from './InMemory.js'
import { R, F } from '../../runtime/index.js'

export class PlatformInvoicesList {
  static fqcn = 'App\\Support\\Lists\\PlatformInvoicesList'
  static get STATUSES(): any {
    return R.once(this, 'STATUSES', () => R.l('مدفوعة', 'غير مدفوعة', 'ملغاة'))
  }

  static async rows($request: any, $all: any = null): Promise<any> {
    let $rows: any, $status: any
    $rows = await InMemory.search(
      $all ?? (await Demo.invoices()),
      Search.term($request),
      ($i: any): any => R.s(R.at($i, 'number')) + ' ' + R.s(R.at($i, 'business'))
    )
    if (R.t(($status = PlatformInvoicesList.status($request)))) {
      $rows = F.array_values(
        F.array_filter($rows, ($i: any): any => R.same(R.at($i, 'status'), $status))
      )
    }
    return InMemory.sort(
      $rows,
      $request,
      R.m(
        ['number', ($i: any): any => R.at($i, 'number')],
        ['business', ($i: any): any => R.at($i, 'business')],
        ['amount', ($i: any): any => R.at($i, 'amount')],
        ['date', ($i: any): any => R.at($i, 'date')]
      )
    )
  }

  static status($request: any): any {
    let $status: any
    $status = R.s(R.call($request, 'query', ['status', '']))
    return F.in_array($status, PlatformInvoicesList.STATUSES, true) ? $status : null
  }
}
R.register(PlatformInvoicesList)
