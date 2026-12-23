// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ReportingPeriod } from './ReportingPeriod.js'
import { Demo } from './Demo.js'
import { Boutiques } from './Boutiques.js'
import { SalesChannel } from './SalesChannel.js'
import { Business } from './Business.js'
import { BoutiqueAccess } from './BoutiqueAccess.js'
import { R, F } from '../../runtime/index.js'

export class Reports {
  static fqcn = 'App\\Support\\Reports'
  static get PERIODS(): any {
    return R.once(this, 'PERIODS', () =>
      R.m(
        ['sales', 'month'],
        ['profit', 'month'],
        ['finance', 'month'],
        ['vat', 'month'],
        ['branches', 'month'],
        ['transfers', 'month'],
        ['expenses', 'month'],
        ['payments', 'month'],
        ['bank', 'month'],
        ['orders', 'month'],
        ['products', 'month'],
        ['stocktake', 'month'],
        ['purchases', 'month'],
        ['staff', 'month'],
        ['activity', 'month'],
        ['customers', 'month'],
        ['addons', 'month'],
        ['marketing', 'month'],
        ['suppliers', 'all'],
        ['costs', 'dates'],
        ['waste', 'dates']
      )
    )
  }

  static async period($key: any, $query: any): Promise<any> {
    let $default: any, $period: any
    $key = R.s($key)
    $default = R.at(Reports.PERIODS, $key) ?? null
    if ($default == null) {
      return null
    }
    if ($default !== 'dates') {
      return await ReportingPeriod.fromQuery($query, $default)
    }
    $default = ReportingPeriod.custom(
      R.call(R.call(F.now(), 'startOfMonth', []), 'toDateString', []),
      R.call(F.now(), 'toDateString', [])
    )
    $period = await ReportingPeriod.fromQuery($query, $default, R.l('dates'))
    if (R.t(R.prop($period, 'preset')) && R.prop($period, 'start') == null) {
      return $default
    }
    return $period
  }

  static periodCapabilities($key: any): any {
    let $dates: any
    $key = R.s($key)
    $dates = (R.at(Reports.PERIODS, $key) ?? null) === 'dates'
    return R.m(
      ['presets', R.t($dates) ? R.l('today', 'week', 'month', 'year') : Demo.RANGES],
      ['yesterday', true],
      ['previous_week', true],
      ['previous_month', true],
      ['previous_year', true],
      ['month', true],
      ['month_range', true],
      ['year', true],
      ['custom', true],
      ['all', true]
    )
  }

  static async periodProp($key: any, $period: any): Promise<any> {
    $key = R.s($key)
    return await R.call($period, 'screen', [
      R.int(await Demo.bid()),
      Reports.periodCapabilities($key),
    ])
  }

  static rowsFor($report: any): any {
    let $totals: any, $rows: any
    $totals = R.at($report, 'boutiqueTotals') ?? null
    if ($totals == null) {
      return Reports.summaryRows(R.at($report, 'summary'))
    }
    $rows = R.same(R.at(R.at($report, 'boutique'), 'kind') ?? null, Boutiques.OWN)
      ? R.l(
          R.l('مبيعات منتجات المتجر', 'gross', true),
          R.l('الكمية المباعة', 'quantity', false),
          R.l('طلبات فيها منتجات المتجر', 'orders', false)
        )
      : R.m(
          [R.NEXT, R.l('إجمالي مبيعات البوتيك', 'gross', true)],
          [R.NEXT, R.l('عمولة المتجر', 'commission', true)],
          [R.NEXT, R.l('المستحق للبوتيك', 'net', true)],
          [R.NEXT, R.l('الكمية المباعة', 'quantity', false)],
          [R.NEXT, R.l('طلبات فيها منتجات البوتيك', 'orders', false)],
          R.spread(
            R.cmp(R.at($totals, 'invoices') ?? 0, 0) > 0
              ? R.l(
                  R.l('فواتير عملاء فيها منتجات البوتيك', 'invoices', false),
                  R.l('منه بانتظار التحصيل', 'awaiting_net', true)
                )
              : R.l()
          )
        )
    return R.call(
      R.call(
        R.call(
          R.call(F.collect($rows), 'filter', [
            ($r: any): any => F.array_key_exists(R.at($r, 1), $totals),
          ]),
          'map',
          [
            ($r: any): any =>
              R.m(
                ['label', F.__(R.at($r, 0))],
                [
                  'value',
                  R.t(R.at($r, 2))
                    ? F.round(R.num(R.at($totals, R.at($r, 1))), 3)
                    : R.int(R.at($totals, R.at($r, 1))),
                ],
                ['money', R.at($r, 2)]
              ),
          ]
        ),
        'values',
        []
      ),
      'all',
      []
    )
  }

  static async salesReport($range: any, $channel: any = null, $boutique: any = null): Promise<any> {
    let $period: any, $business: any, $scope: any, $branch: any, $scoped: any
    if ($channel != null) $channel = R.s($channel)
    $period = R.isA($range, 'App\\Support\\ReportingPeriod')
      ? $range
      : ReportingPeriod.preset($range)
    $channel = R.t(
      R.call(await R.call(F.collect(SalesChannel.options()), 'pluck', ['value']), 'contains', [
        $channel,
      ])
    )
      ? $channel
      : null
    $business = await Business.query().find(await Demo.bid())
    $scope = await Boutiques.scope($business, $boutique)
    $branch = await Demo.currentBranchId()
    $scoped = $scope != null
    return R.m(
      ['summary', R.t($scoped) ? null : await Demo.reportSummary($period, $channel, $branch)],
      ['salesSeries', await Demo.salesTrend($period, $channel, $branch, $scope)],
      [
        'paymentDistribution',
        R.t($scoped) ? null : await Demo.paymentDistribution($period, $channel, $branch),
      ],
      ['topSellingProducts', await Demo.topSellingProducts(5, $period, $branch, $channel, $scope)],
      [
        'boutiqueTotals',
        R.t($scoped)
          ? await BoutiqueAccess.totals(
              $scope,
              await Boutiques.soldTotals(
                R.int(await Demo.bid()),
                $scope,
                R.prop($period, 'start'),
                $branch,
                $channel,
                R.call(R.call(R.prop($period, 'end'), 'copy', [], true), 'subSecond', [], true)
              ),
              R.call(F.auth(), 'user', [])
            )
          : null,
      ],
      [
        'boutique',
        $scope == null
          ? null
          : R.same($scope, Boutiques.OWN)
            ? R.m(['kind', Boutiques.OWN], ['id', null], ['name', null])
            : R.m(
                ['kind', 'boutique'],
                ['id', R.int(R.prop($scope, 'id'))],
                ['name', R.call($scope, 'label', [])]
              ),
      ],
      ['boutiqueLabel', Boutiques.scopeLabel($scope)],
      ['boutiques', await Boutiques.options($business)],
      ['range', R.call($period, 'range', [])],
      ['period', await Reports.periodProp('sales', $period)],
      ['channel', $channel],
      ['channels', SalesChannel.options()],
      ['branchName', await Demo.scopeName(true)],
      ['branchId', $branch]
    )
  }

  static summaryRows($summary: any): any {
    let $rows: any
    $rows = R.l(
      R.l('إجمالي المبيعات', 'sales', true),
      R.l('منها إضافات', 'addons', true),
      R.l('تكلفة البضاعة المباعة', 'cogs', true),
      R.l('صافي الربح', 'profit', true),
      R.l('المصروفات التشغيلية', 'expenses', true),
      R.l('الضريبة المحصّلة', 'tax', true),
      R.l('المنتجات', 'products', false),
      R.l('تنبيهات المخزون', 'inventory_alerts', false),
      R.l('الموظفون', 'employees', false),
      R.l('العملاء', 'customers', false),
      R.l('وسائل الدفع', 'payment_methods', false)
    )
    return R.call(
      R.call(F.collect($rows), 'map', [
        ($r: any): any =>
          R.m(
            ['label', F.__(R.at($r, 0))],
            [
              'value',
              R.t(R.at($r, 2))
                ? F.round(R.num(R.at($summary, R.at($r, 1)) ?? 0), 3)
                : R.int(R.at($summary, R.at($r, 1)) ?? 0),
            ],
            ['money', R.at($r, 2)]
          ),
      ]),
      'all',
      []
    )
  }
}
R.register(Reports)
