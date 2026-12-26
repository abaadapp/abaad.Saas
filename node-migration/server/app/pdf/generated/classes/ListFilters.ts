// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Search } from './Search.js'
import { ReportingPeriod } from './ReportingPeriod.js'
import { SalesChannel } from './SalesChannel.js'
import { OrderStatus } from './OrderStatus.js'
import { Demo } from './Demo.js'
import { Business } from './Business.js'
import { Boutiques } from './Boutiques.js'
import { R, F } from '../../runtime/index.js'

export class ListFilters {
  static fqcn = 'App\\Support\\ListFilters'

  static customers($q: any, $request: any): any {
    let $s: any, $like: any
    if (R.t(($s = Search.term($request)))) {
      $like = Search.like()
      R.call($q, 'where', [
        ($w: any): any =>
          R.call(
            R.call(
              R.call(R.call($w, 'where', ['name', $like, '' + '%' + R.s($s) + '%']), 'orWhere', [
                'name_en',
                $like,
                '' + '%' + R.s($s) + '%',
              ]),
              'orWhere',
              ['phone', $like, '' + '%' + R.s($s) + '%']
            ),
            'orWhere',
            ['email', $like, '' + '%' + R.s($s) + '%']
          ),
      ])
    }
    if (R.s(R.call($request, 'query', ['missing'])) === 'language') {
      R.call($q, 'whereNull', ['language'])
    }
    return $q
  }

  static async expensePeriod($request: any): Promise<any> {
    return await ReportingPeriod.fromQuery(
      R.call($request, 'query', []),
      ReportingPeriod.month(R.call(F.now(), 'format', ['Y-m'])),
      R.l('dates', 'month')
    )
  }

  static async expenses($q: any, $request: any): Promise<any> {
    let $s: any, $like: any, $type: any, $status: any
    R.call(await ListFilters.expensePeriod($request), 'bound', [$q, 'spent_at', true])
    R.call($q, 'payrollVisible', [])
    if (R.t(($s = Search.term($request)))) {
      $like = Search.like()
      R.call($q, 'where', [
        ($w: any): any =>
          R.call(
            R.call(R.call($w, 'where', ['reference', $like, '' + '%' + R.s($s) + '%']), 'orWhere', [
              'description',
              $like,
              '' + '%' + R.s($s) + '%',
            ]),
            'orWhere',
            ['type', $like, '' + '%' + R.s($s) + '%']
          ),
      ])
    }
    if (R.t(($type = R.call($request, 'query', ['type'])))) {
      R.call($q, 'where', ['type', $type])
    }
    if (R.t(($status = R.call($request, 'query', ['status'])))) {
      R.call($q, 'where', ['status', $status])
    }
    return $q
  }

  static async orderPeriod($request: any): Promise<any> {
    return await ReportingPeriod.fromQuery(
      R.call($request, 'query', []),
      ReportingPeriod.all(),
      R.l('dates')
    )
  }

  static async orders($q: any, $request: any): Promise<any> {
    let $s: any, $like: any, $pm: any, $st: any, $when: any, _t1: any
    if (R.t(($s = Search.term($request)))) {
      $like = Search.like()
      R.call($q, 'where', [
        ($w: any): any =>
          R.call(
            R.call(R.call($w, 'where', ['number', $like, '' + '%' + R.s($s) + '%']), 'orWhere', [
              'customer_name',
              $like,
              '' + '%' + R.s($s) + '%',
            ]),
            'orWhere',
            ['employee_name', $like, '' + '%' + R.s($s) + '%']
          ),
      ])
    }
    if (R.t(($pm = R.call($request, 'query', ['payment'])))) {
      R.call($q, 'where', ['payment_method', $pm])
    }
    if (R.t(($st = R.call($request, 'query', ['status'])))) {
      R.call($q, 'where', ['status', $st])
    }
    SalesChannel.scope($q, R.call($request, 'query', ['channel']))
    R.call(await ListFilters.orderPeriod($request), 'bound', [$q, 'ordered_at'])
    if (R.t(($when = R.call($request, 'query', ['when'])))) {
      ;((_t1 = $when),
        _t1 === 'today'
          ? R.call($q, 'whereBetween', [
              'scheduled_for',
              R.l(R.call(F.now(), 'startOfDay', []), R.call(F.now(), 'endOfDay', [])),
            ])
          : _t1 === 'tomorrow'
            ? R.call($q, 'whereBetween', [
                'scheduled_for',
                R.l(
                  R.call(R.call(F.now(), 'addDay', []), 'startOfDay', []),
                  R.call(R.call(F.now(), 'addDay', []), 'endOfDay', [])
                ),
              ])
            : _t1 === 'upcoming'
              ? R.call($q, 'where', [
                  'scheduled_for',
                  '>',
                  R.call(R.call(F.now(), 'addDay', []), 'endOfDay', []),
                ])
              : _t1 === 'overdue'
                ? R.call(R.call($q, 'where', ['scheduled_for', '<', F.now()]), 'whereNotIn', [
                    'status',
                    OrderStatus.CLOSED,
                  ])
                : null)
    }
    return $q
  }

  static async products($q: any, $request: any): Promise<any> {
    let $c: any, $st: any, $scope: any, $stock: any, _t1: any
    await Search.match($q, R.l('name', 'name_en', 'sku', 'barcode'), Search.term($request))
    if (R.t(($c = R.call($request, 'query', ['category'])))) {
      R.call($q, 'whereHas', ['category', ($w: any): any => R.call($w, 'where', ['name', $c])])
    }
    if (($st = R.call($request, 'query', ['status'])) != null && $st !== '') {
      R.call($q, 'where', ['active', $st === 'active'])
    }
    if (R.t(R.call($request, 'filled', ['boutique']))) {
      $scope = await Boutiques.scope(
        await Business.query().find(await Demo.bid()),
        R.call($request, 'query', ['boutique'])
      )
      if (R.same($scope, Boutiques.OWN)) {
        R.call($q, 'whereNull', ['boutique_id'])
      } else if ($scope != null) {
        R.call($q, 'where', ['boutique_id', R.prop($scope, 'id')])
      }
    }
    if (R.t(($stock = R.call($request, 'query', ['stock'])))) {
      if (F.in_array($stock, R.l('نفد المخزون', 'منخفض', 'متوفر', 'راكد'), true)) {
        R.call($q, 'where', ['tracks_stock', true])
      }
      ;((_t1 = $stock),
        _t1 === 'نفد المخزون'
          ? R.call($q, 'where', ['quantity', '<=', 0])
          : _t1 === 'منخفض'
            ? R.call(R.call($q, 'whereColumn', ['quantity', '<', 'alert_qty']), 'where', [
                'quantity',
                '>',
                0,
              ])
            : _t1 === 'متوفر'
              ? R.call($q, 'whereColumn', ['quantity', '>=', 'alert_qty'])
              : _t1 === 'راكد'
                ? R.call(R.call($q, 'where', ['quantity', '>', 0]), 'whereDoesntHave', [
                    'orderItems',
                    ($w: any): any =>
                      R.call($w, 'whereHas', [
                        'order',
                        ($o: any): any =>
                          R.call($o, 'where', [
                            'ordered_at',
                            '>=',
                            R.call(F.now(), 'subDays', [90]),
                          ]),
                      ]),
                  ])
                : null)
    }
    return $q
  }
}
R.register(ListFilters)
