// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { Transaction } from './Transaction.js'
import { Search } from './Search.js'
import { ReportingPeriod } from './ReportingPeriod.js'
import { Sort } from './Sort.js'
import { Books } from './Books.js'
import { R, F } from '../../runtime/index.js'

export class TransactionsList {
  static fqcn = 'App\\Support\\Lists\\TransactionsList'
  static get SORTS(): any {
    return R.once(this, 'SORTS', () =>
      R.m(
        ['reference', 'reference'],
        ['date', 'occurred_at'],
        ['description', 'description'],
        ['amount', 'amount']
      )
    )
  }

  static async filtered($request: any): Promise<any> {
    let $q: any, $s: any, $like: any, $kind: any
    $q = R.call(
      Transaction.query().where(
        'business_id',
        R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid())
      ),
      'with',
      ['order:id,status,number', 'customerPayment:id,cancelled_at']
    )
    if (R.t(($s = Search.term($request)))) {
      $like = Search.like()
      R.call($q, 'where', [
        ($w: any): any =>
          R.call(R.call($w, 'where', ['reference', $like, '' + '%' + R.s($s) + '%']), 'orWhere', [
            'description',
            $like,
            '' + '%' + R.s($s) + '%',
          ]),
      ])
    }
    if (R.t(($kind = R.call($request, 'query', ['kind'])))) {
      R.call($q, 'where', ['kind', $kind])
    }
    R.call(await TransactionsList.period($request), 'bound', [$q, 'occurred_at'])
    return $q
  }

  static async period($request: any): Promise<any> {
    return await ReportingPeriod.fromQuery(
      R.call($request, 'query', []),
      ReportingPeriod.all(),
      R.l('dates')
    )
  }

  static async query($request: any): Promise<any> {
    let $q: any
    $q = await TransactionsList.filtered($request)
    await Sort.apply($q, $request, TransactionsList.SORTS, ($w: any): any =>
      R.call($w, 'orderByDesc', ['occurred_at'])
    )
    R.call($q, 'orderByDesc', ['id'])
    return $q
  }

  static async row($t: any): Promise<any> {
    return R.m(
      ['id', R.prop($t, 'id')],
      ['reference', R.prop($t, 'reference')],
      ['date', R.call(F.optional(R.prop($t, 'occurred_at')), 'format', ['Y-m-d H:i'])],
      ['description', R.prop($t, 'description')],
      ['method', R.prop($t, 'method')],
      ['type', R.prop($t, 'type')],
      ['kind', R.prop($t, 'kind')],
      ['kind_label', Books.label(R.prop($t, 'kind'))],
      ['amount', R.num(R.prop($t, 'amount'))],
      ['employee', R.prop($t, 'employee_name')],
      ['posted', R.prop($t, 'journal_entry_id') != null],
      ['cancelled', await R.call($t, 'isCancelled', [])],
      ['invoice', R.prop(await R.prop($t, 'order'), 'number')]
    )
  }

  static async rows($request: any): Promise<any> {
    return R.call(
      await R.call(await R.call(await TransactionsList.query($request), 'get', []), 'map', [
        async ($t: any) => await TransactionsList.row($t),
      ]),
      'all',
      []
    )
  }

  static async summary($filtered: any): Promise<any> {
    let $totals: any
    $totals = await R.call(
      R.call(
        R.call(R.call(R.call(R.clone($filtered), 'reorder', []), 'notCancelled', []), 'selectRaw', [
          'type, COALESCE(SUM(amount),0) total',
        ]),
        'groupBy',
        ['type']
      ),
      'pluck',
      ['total', 'type']
    )
    return R.m(
      ['in', F.round(R.num(R.at($totals, 'دخل') ?? 0), 3)],
      ['out', F.round(R.num(R.at($totals, 'مصروف') ?? 0), 3)],
      ['transfers', F.round(R.num(R.at($totals, 'تحويل') ?? 0), 3)]
    )
  }
}
R.register(TransactionsList)
