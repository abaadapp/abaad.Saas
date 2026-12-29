// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { ReportingPeriod } from './ReportingPeriod.js'
import { Demo } from './Demo.js'
import { Boutiques } from './Boutiques.js'
import { SalesChannel } from './SalesChannel.js'
import { Business } from './Business.js'
import { BoutiqueAccess } from './BoutiqueAccess.js'
import { R, F } from '../../render/runtime.js'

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
  static get ALL(): any {
    return R.once(this, 'ALL', () =>
      R.l(
        R.m(
          ['key', 'sales'],
          ['category', 'financial'],
          ['section', 'reports'],
          ['title', 'ملخّص المبيعات'],
          ['desc', 'المبيعات والأرباح والمصروفات والضريبة، ومنحنى السنة والأكثر مبيعًا.'],
          ['icon', 'trending-up'],
          ['route', 'admin.reports.sales']
        ),
        R.m(
          ['key', 'profit'],
          ['category', 'financial'],
          ['section', 'reports'],
          ['title', 'صافي الربح'],
          [
            'desc',
            'الإيرادات والتكلفة والمصروفات وصافي الربح وهامش الربح للنشاط أو الفرع خلال الفترة المختارة.',
          ],
          ['icon', 'scale'],
          ['route', 'admin.reports.profit']
        ),
        R.m(
          ['key', 'finance'],
          ['category', 'financial'],
          ['section', 'finance'],
          ['title', 'الحركة المالية'],
          ['desc', 'المقبوضات والمدفوعات وصافي الحركة المالية خلال الفترة المختارة.'],
          ['icon', 'wallet'],
          ['route', 'admin.reports.finance']
        ),
        R.m(
          ['key', 'vat'],
          ['category', 'financial'],
          ['section', 'reports'],
          ['title', 'ضريبة القيمة المضافة'],
          ['desc', 'ما حصّلتَه من ضريبة وما دفعتَه، والفرقُ المستحقّ — شهرًا بشهر.'],
          ['icon', 'percent'],
          ['route', 'admin.reports.vat']
        ),
        R.m(
          ['key', 'expenses'],
          ['category', 'financial'],
          ['section', 'expenses'],
          ['title', 'المصروفات'],
          ['desc', 'المصروفات حسب النوع والتاريخ ومن سجّلها.'],
          ['icon', 'arrow-down-circle'],
          ['route', 'admin.reports.expenses']
        ),
        R.m(
          ['key', 'costs'],
          ['category', 'financial'],
          ['section', 'finance'],
          ['title', 'التكاليف والخسائر'],
          [
            'desc',
            'ما أنقص الربح في المدّة كما قيّده دفتر الأستاذ: تكلفة المبيعات والموظفون والتشغيل والإهلاك وخسائر المخزون، مقارنةً بالمدّة السابقة.',
          ],
          ['icon', 'trending-down'],
          ['route', 'admin.reports.costs']
        ),
        R.m(
          ['key', 'payments'],
          ['category', 'financial'],
          ['section', 'finance'],
          ['title', 'وسائل الدفع'],
          ['desc', 'توزيع التحصيل على النقد والبطاقة وبقية الوسائل.'],
          ['icon', 'credit-card'],
          ['route', 'admin.reports.payments']
        ),
        R.m(
          ['key', 'bank'],
          ['category', 'financial'],
          ['section', 'finance'],
          ['title', 'كشف الحساب البنكي'],
          ['desc', 'مطابقة حركات البنك بحركات النظام، وما لم يُطابَق منها.'],
          ['icon', 'landmark'],
          ['route', 'admin.reports.bank']
        ),
        R.m(
          ['key', 'orders'],
          ['category', 'operational'],
          ['section', 'orders'],
          ['title', 'الطلبات'],
          ['desc', 'كل طلبٍ بحالته وفرعه وقيمته ووسيلة دفعه.'],
          ['icon', 'shopping-cart'],
          ['route', 'admin.reports.orders']
        ),
        R.m(
          ['key', 'products'],
          ['category', 'operational'],
          ['section', 'products'],
          ['title', 'المنتجات'],
          ['desc', 'المنتجات وأسعارها وأقسامها وكمياتها المتاحة.'],
          ['icon', 'package'],
          ['route', 'admin.reports.products']
        ),
        R.m(
          ['key', 'inventory'],
          ['category', 'operational'],
          ['section', 'inventory'],
          ['title', 'المخزون والكميات'],
          ['desc', 'رصيد كل صنف وحدّه الأدنى وما بلغ حدّ إعادة الطلب.'],
          ['icon', 'boxes'],
          ['route', 'admin.reports.inventory']
        ),
        R.m(
          ['key', 'stocktake'],
          ['category', 'operational'],
          ['section', 'inventory'],
          ['title', 'عمليات جرد المخزون'],
          ['desc', 'ما عُدّ وأين فارق الدفترُ الواقع: النقص والزيادة وقيمتهما لكل فرع.'],
          ['icon', 'clipboard-list'],
          ['route', 'admin.reports.stocktake']
        ),
        R.m(
          ['key', 'transfers'],
          ['category', 'operational'],
          ['section', 'inventory'],
          ['title', 'سجل نقل المخزون'],
          [
            'desc',
            'سندات النقل بين الفروع خلال الفترة: الكميات المرسلة والمستلمة والفروقات ومن نفّذ كل مرحلة.',
          ],
          ['icon', 'arrow-left-right'],
          ['route', 'admin.reports.transfers']
        ),
        R.m(
          ['key', 'branches'],
          ['category', 'analytical'],
          ['section', 'reports'],
          ['title', 'أداء الفروع'],
          [
            'desc',
            'مبيعات كل فرع وأرباحه ومخزونه وطلباته المفتوحة جنبًا إلى جنب، مع ملخّص النشاط كلّه.',
          ],
          ['icon', 'building'],
          ['route', 'admin.reports.branches']
        ),
        R.m(
          ['key', 'branchesWeekly'],
          ['category', 'analytical'],
          ['section', 'reports'],
          ['title', 'التقرير الأسبوعي للفروع'],
          [
            'desc',
            'ملخّص أسبوعٍ لجميع الفروع: المبيعات والأرباح والأكثر مبيعًا والمخزون المنخفض والتحويلات والفروقات.',
          ],
          ['icon', 'calendar-range'],
          ['route', 'admin.reports.branchesWeekly']
        ),
        R.m(
          ['key', 'purchases'],
          ['category', 'operational'],
          ['section', 'purchases'],
          ['title', 'أوامر الشراء'],
          ['desc', 'أوامر الشراء وقيمتها وحالة استلامها لكل مورّد.'],
          ['icon', 'truck'],
          ['route', 'admin.reports.purchases']
        ),
        R.m(
          ['key', 'suppliers'],
          ['category', 'operational'],
          ['section', 'suppliers'],
          ['title', 'المورّدون'],
          ['desc', 'بيانات المورّدين وعدد أوامر الشراء لكل واحد.'],
          ['icon', 'store'],
          ['route', 'admin.reports.suppliers']
        ),
        R.m(
          ['key', 'staff'],
          ['category', 'operational'],
          ['section', 'employees'],
          ['title', 'أداء الموظفين'],
          ['desc', 'مبيعات كل موظف في الفترة المختارة وفرعه وحالته.'],
          ['icon', 'users'],
          ['route', 'admin.reports.staff']
        ),
        R.m(
          ['key', 'activity'],
          ['category', 'operational'],
          ['section', 'settings'],
          ['title', 'سجل النشاط'],
          ['desc', 'من فعل ماذا ومتى على النظام.'],
          ['icon', 'history'],
          ['route', 'admin.reports.activity']
        ),
        R.m(
          ['key', 'customers'],
          ['category', 'analytical'],
          ['section', 'customers'],
          ['title', 'العملاء الأكثر إنفاقًا'],
          ['desc', 'من يشتري أكثر، وكم مرّةً اشترى وكم أنفق.'],
          ['icon', 'star'],
          ['route', 'admin.reports.customers']
        ),
        R.m(
          ['key', 'waste'],
          ['category', 'analytical'],
          ['section', 'reports'],
          ['title', 'تحليلات الهالك'],
          ['desc', 'ما تلف وما فُقد: قيمته واتجاهه، وأيّ صنفٍ وفرعٍ يبتلعه.'],
          ['icon', 'trash-2'],
          ['route', 'admin.reports.waste']
        ),
        R.m(
          ['key', 'seasons'],
          ['category', 'analytical'],
          ['section', 'reports'],
          ['title', 'أداء المواسم'],
          ['desc', 'مبيعات كل موسم وتكلفتها ومجمل ربحها — ممّا نُسب إليه في الصندوق.'],
          ['icon', 'calendar-days'],
          ['route', 'admin.reports.seasons']
        ),
        R.m(
          ['key', 'addons'],
          ['category', 'analytical'],
          ['section', 'reports'],
          ['title', 'الإضافات'],
          [
            'desc',
            'ما بيع من الإضافات: كم مرّةً وفي كم طلب، وقيمتُها وتكلفتُها وربحُها — جزءٌ من المبيعات لا فوقها.',
          ],
          ['icon', 'gift'],
          ['route', 'admin.reports.addons']
        ),
        R.m(
          ['key', 'marketing'],
          ['category', 'analytical'],
          ['section', 'marketing'],
          ['title', 'الكوبونات والتسويق'],
          ['desc', 'استخدام الكوبونات وقيمة الخصومات والإيراد المرتبط بها.'],
          ['icon', 'ticket-percent'],
          ['route', 'admin.reports.marketing']
        )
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

  static sectionForRoute($route: any): any {
    let $report: any
    $route = R.s($route)
    L1: for (const [, v1] of R.each(Reports.ALL)) {
      $report = v1
      if (R.same(R.at($report, 'route'), $route)) {
        return R.at($report, 'section')
      }
    }
    return null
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
