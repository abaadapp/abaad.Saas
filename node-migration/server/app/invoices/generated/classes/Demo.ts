// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Order } from './Order.js'
import { OrderItemAddon } from './OrderItemAddon.js'
import { Money } from './Money.js'
import { Currency } from './Currency.js'
import { Business } from './Business.js'
import { Setting } from './Setting.js'
import { SalesChannel } from './SalesChannel.js'
import { OrderItem } from './OrderItem.js'
import { Ledger } from './Ledger.js'
import { BoutiqueInvoicePieces } from './BoutiqueInvoicePieces.js'
import { InvoiceStock } from './InvoiceStock.js'
import { Branch } from './Branch.js'
import { BranchStock } from './BranchStock.js'
import { Product } from './Product.js'
import { Invoice } from './Invoice.js'
import { Transaction } from './Transaction.js'
import { ReportingPeriod } from './ReportingPeriod.js'
import { AddonSales } from './AddonSales.js'
import { User } from './User.js'
import { Customer } from './Customer.js'
import { Billing } from './Billing.js'
import { Boutiques } from './Boutiques.js'
import { BoutiqueInvoiceDues } from './BoutiqueInvoiceDues.js'
import { Subscription } from './Subscription.js'
import { Supplier } from './Supplier.js'
import { Category } from './Category.js'
import { CategoryName } from './CategoryName.js'
import { Vat } from './Vat.js'
import { R, F, Carbon, DB } from '../../render/runtime.js'

export class Demo {
  static fqcn = 'App\\Support\\Demo'
  static get SYMBOLS(): any {
    return R.once(this, 'SYMBOLS', () =>
      R.m(
        ['OMR', 'ر.ع'],
        ['AED', 'د.إ'],
        ['SAR', 'ر.س'],
        ['KWD', 'د.ك'],
        ['BHD', 'د.ب'],
        ['QAR', 'ر.ق'],
        ['JOD', 'د.أ'],
        ['EGP', 'ج.م'],
        ['USD', '$'],
        ['EUR', '€'],
        ['GBP', '£']
      )
    )
  }
  static get RANGES(): any {
    return R.once(this, 'RANGES', () => R.l('today', 'week', 'month', 'year', 'all'))
  }
  static get WEEK_START(): any {
    return R.once(this, 'WEEK_START', () => Carbon.SUNDAY)
  }
  static get TILL_BRANCH(): any {
    return R.once(this, 'TILL_BRANCH', () => 'abaad.till_branch')
  }
  static get AR_MONTHS(): any {
    return R.once(this, 'AR_MONTHS', () =>
      R.m(
        [1, 'يناير'],
        [2, 'فبراير'],
        [3, 'مارس'],
        [4, 'أبريل'],
        [5, 'مايو'],
        [6, 'يونيو'],
        [7, 'يوليو'],
        [8, 'أغسطس'],
        [9, 'سبتمبر'],
        [10, 'أكتوبر'],
        [11, 'نوفمبر'],
        [12, 'ديسمبر']
      )
    )
  }
  static get WEEK_END(): any {
    return R.once(this, 'WEEK_END', () => Carbon.SATURDAY)
  }
  static get COSTED_QTY(): any {
    return R.once(
      this,
      'COSTED_QTY',
      () =>
        'SUM(CASE WHEN cost > 0 OR boutique_id IS NOT NULL THEN quantity ELSE 0 END) as costed_qty'
    )
  }
  static get _baseCur(): any {
    return R.sget(this, 'baseCur', () => null)
  }
  static set _baseCur(v: any) {
    R.sset(this, 'baseCur', v)
  }
  static get _baseBid(): any {
    return R.sget(this, 'baseBid', () => null)
  }
  static set _baseBid(v: any) {
    R.sset(this, 'baseBid', v)
  }
  static get _displayCur(): any {
    return R.sget(this, 'displayCur', () => null)
  }
  static set _displayCur(v: any) {
    R.sset(this, 'displayCur', v)
  }
  static get _displayBid(): any {
    return R.sget(this, 'displayBid', () => null)
  }
  static set _displayBid(v: any) {
    R.sset(this, 'displayBid', v)
  }

  static async addonCostByBucket(
    $bid: any,
    $start: any,
    $end: any,
    $branchId: any,
    $bucket: any
  ): Promise<any> {
    let $orders: any
    $bid = R.int($bid)
    if ($branchId != null) $branchId = R.int($branchId)
    $bucket = R.s($bucket)
    $orders = R.call(
      R.call(
        R.call(
          R.call(R.call(Order.query().where('business_id', $bid), 'sold', []), 'when', [
            $start,
            ($q: any): any => R.call($q, 'where', ['ordered_at', '>=', $start]),
          ]),
          'when',
          [$end, ($q: any): any => R.call($q, 'where', ['ordered_at', '<', $end])]
        ),
        'when',
        [$branchId, ($q: any): any => R.call($q, 'where', ['branch_id', $branchId])]
      ),
      'select',
      ['id']
    )
    return R.call(
      R.call(
        await R.call(
          R.call(
            R.call(
              R.call(
                R.call(OrderItemAddon.query(), 'join', [
                  'order_items',
                  'order_items.id',
                  '=',
                  'order_item_addons.order_item_id',
                ]),
                'whereIn',
                ['order_items.order_id', $orders]
              ),
              'selectRaw',
              [
                '' +
                  R.s($bucket) +
                  ' as bucket, SUM(COALESCE(order_item_addons.cost, 0) * order_item_addons.quantity) as cost',
              ]
            ),
            'groupBy',
            ['bucket']
          ),
          'get',
          []
        ),
        'mapWithKeys',
        [($r: any): any => R.m([R.s(R.prop($r, 'bucket')), R.num(R.prop($r, 'cost'))])]
      ),
      'all',
      []
    )
  }

  static async amountBase($value: any): Promise<any> {
    return Money.amount(R.num($value), await Demo.baseCurrency())
  }

  static async baseCurrency(): Promise<any> {
    let $s: any, $c: any, _t1: any, $cur: any, $code: any
    if (Demo._baseCur != null && R.same(Demo._baseBid, await Demo.bid())) {
      return Demo._baseCur
    }
    Demo._baseBid = await Demo.bid()
    $s = await Demo.businessSettings()
    $c = await R.call(
      R.call(Currency.query().where('business_id', await Demo.bid()), 'where', ['is_base', true]),
      'first',
      []
    )
    if (R.t($c)) {
      $cur = R.m(
        ['code', R.prop($c, 'code')],
        ['symbol', R.t((_t1 = R.prop($c, 'symbol'))) ? _t1 : R.prop($c, 'code')],
        ['rate', R.num(R.prop($c, 'rate'))],
        ['is_base', true]
      )
    } else {
      $code = F.strtoupper(F.trim(R.s(R.at($s, 'currency') ?? '')))
      $code = R.t(F.preg_match('/^[A-Z]{3}$/', $code)) ? $code : 'OMR'
      $cur = R.m(
        ['code', $code],
        ['symbol', R.at(Demo.SYMBOLS, $code) ?? $code],
        ['rate', 1],
        ['is_base', true]
      )
    }
    return (Demo._baseCur = Demo.withFormat($cur, $s))
  }

  static async bid(): Promise<any> {
    let $u: any
    $u = R.call(F.auth(), 'user', [])
    if (R.t($u) && R.t(R.prop($u, 'business_id'))) {
      return R.int(R.prop($u, 'business_id'))
    }
    if (
      R.t(R.call(F.app(), 'runningInConsole', [])) &&
      !R.t(R.call(F.app(), 'runningUnitTests', []))
    ) {
      return R.int((await Business.query().min('id')) ?? 0)
    }
    return 0
  }

  static bucketSql($column: any, $unit: any): any {
    let $driver: any, _t1: any, _t2: any
    $column = R.s($column)
    $unit = R.s($unit)
    $driver = R.call(DB.connection(), 'getDriverName', [])
    return (
      (_t1 = R.l($driver === 'mariadb' ? 'mysql' : $driver, $unit)),
      R.same(_t1, R.l('pgsql', 'hour'))
        ? '' + 'to_char(' + R.s($column) + ", 'HH24')"
        : R.same(_t1, R.l('pgsql', 'day'))
          ? '' + 'to_char(' + R.s($column) + ", 'YYYY-MM-DD')"
          : R.same(_t1, R.l('pgsql', 'month'))
            ? '' + 'to_char(' + R.s($column) + ", 'YYYY-MM')"
            : R.same(_t1, R.l('mysql', 'hour'))
              ? '' + 'DATE_FORMAT(' + R.s($column) + ", '%H')"
              : R.same(_t1, R.l('mysql', 'day'))
                ? '' + 'DATE_FORMAT(' + R.s($column) + ", '%Y-%m-%d')"
                : R.same(_t1, R.l('mysql', 'month'))
                  ? '' + 'DATE_FORMAT(' + R.s($column) + ", '%Y-%m')"
                  : ((_t2 = $unit),
                    _t2 === 'hour'
                      ? '' + "strftime('%H', " + R.s($column) + ')'
                      : _t2 === 'day'
                        ? '' + "strftime('%Y-%m-%d', " + R.s($column) + ')'
                        : '' + "strftime('%Y-%m', " + R.s($column) + ')')
    )
  }

  static async business($id: any): Promise<any> {
    let $business: any
    $business = F.is_numeric($id)
      ? await R.call(Business.query().with('plan'), 'find', [R.int($id)])
      : null
    return R.t($business) ? await Demo.businessRow($business) : R.l()
  }

  static async businessName(): Promise<any> {
    let $bid: any
    $bid = await Demo.bid()
    return (await R.call(Business.query().where('id', $bid), 'value', ['name'])) ?? F.__('متجري')
  }

  static async businessPerformance(): Promise<any> {
    let $sold: any
    $sold = ($q: any): any => R.call($q, 'sold', [])
    return R.call(
      await R.call(
        await R.call(
          R.call(R.call(R.call(Business.query(), 'real', []), 'with', ['plan']), 'withCount', [
            R.m([R.NEXT, 'products'], [R.NEXT, 'users'], ['orders as orders_count', $sold]),
          ]),
          'get',
          []
        ),
        'map',
        [
          async ($b: any) =>
            R.m(
              ['id', R.prop($b, 'id')],
              ['name', R.prop($b, 'name')],
              ['logo', R.prop($b, 'logo')],
              ['owner', R.prop($b, 'owner_name')],
              ['city', R.prop($b, 'city')],
              ['branches', R.prop($b, 'branches_count')],
              ['employees', R.int(R.prop($b, 'users_count'))],
              ['products', R.int(R.prop($b, 'products_count'))],
              ['orders', R.int(R.prop($b, 'orders_count'))],
              ['status', R.prop($b, 'status')],
              ['plan', R.prop(await R.prop($b, 'plan'), 'name') ?? '—'],
              [
                'sales',
                R.num(
                  await R.call(
                    R.call(Order.query().where('business_id', R.prop($b, 'id')), 'sold', []),
                    'sum',
                    ['total']
                  )
                ),
              ]
            ),
        ]
      ),
      'all',
      []
    )
  }

  static async businessRow($b: any): Promise<any> {
    return R.m(
      ['id', R.prop($b, 'id')],
      ['name', R.prop($b, 'name')],
      ['name_en', R.prop($b, 'name_en')],
      ['type', R.prop($b, 'type')],
      ['owner', R.prop($b, 'owner_name')],
      ['phone', R.prop($b, 'phone')],
      ['email', R.prop($b, 'email')],
      ['plan', R.prop(await R.prop($b, 'plan'), 'name') ?? '—'],
      ['status', R.prop($b, 'status')],
      ['registered', R.call(F.optional(R.prop($b, 'starts_at')), 'format', ['Y-m-d']) ?? '—'],
      ['branches', R.prop($b, 'branches_count')],
      ['logo', R.prop($b, 'logo')],
      ['city', R.prop($b, 'city')],
      ['country', R.prop($b, 'country')]
    )
  }

  static async businessSettings(): Promise<any> {
    return R.call(
      await R.call(Setting.query().where('business_id', await Demo.bid()), 'pluck', [
        'value',
        'key',
      ]),
      'all',
      []
    )
  }

  static async businessesGrowthSeries(): Promise<any> {
    return await Demo.yearSeries(
      R.call(Business.query(), 'real', []),
      'starts_at',
      'COUNT(*)',
      R.call(R.call(F.now(), 'startOfYear', []), 'toDateString', []),
      R.call(R.call(F.now(), 'endOfYear', []), 'toDateString', []),
      false
    )
  }

  static async cogsByBucket(
    $bid: any,
    $start: any,
    $end: any = null,
    $branchId: any = null,
    $channel: any = null,
    $unit: any = null
  ): Promise<any> {
    let $costs: any, $cogs: any, $bucket: any, $key: any, $cost: any, $entryBucket: any
    $bid = R.int($bid)
    if ($branchId != null) $branchId = R.int($branchId)
    if ($channel != null) $channel = R.s($channel)
    if ($unit != null) $unit = R.s($unit)
    $costs = await R.call(R.call(DB.table('products'), 'where', ['business_id', $bid]), 'pluck', [
      'cost',
      'id',
    ])
    $cogs = R.l()
    $bucket =
      $unit == null
        ? "'all'"
        : '(select ' +
          R.s(Demo.bucketSql('ordered_at', $unit)) +
          ' from orders where orders.id = order_items.order_id)'
    await R.call(
      await R.call(
        R.call(
          R.call(
            OrderItem.query().whereHas('order', ($q: any): any => {
              R.call(
                R.call(
                  R.call(R.call(R.call($q, 'where', ['business_id', $bid]), 'sold', []), 'when', [
                    $start,
                    ($x: any): any => R.call($x, 'where', ['ordered_at', '>=', $start]),
                  ]),
                  'when',
                  [$end, ($x: any): any => R.call($x, 'where', ['ordered_at', '<', $end])]
                ),
                'when',
                [$branchId, ($x: any): any => R.call($x, 'where', ['branch_id', $branchId])]
              )
              SalesChannel.scope($q, $channel)
            }),
            'selectRaw',
            [
              '' +
                R.s($bucket) +
                ' as bucket, product_id, SUM(quantity) as qty, SUM(cost * quantity) as cost_snapshot, ' +
                R.s(Demo.COSTED_QTY),
            ]
          ),
          'groupBy',
          ['bucket', 'product_id']
        ),
        'get',
        []
      ),
      'each',
      [
        ($r: any): any => {
          let $key: any
          $key = R.s(R.prop($r, 'bucket'))
          $cogs = R.put(
            $cogs,
            [$key],
            R.cp(
              R.add(
                R.add(R.at($cogs, $key) ?? 0, R.num(R.prop($r, 'cost_snapshot'))),
                R.num(R.at($costs, R.prop($r, 'product_id')) ?? 0) *
                  (R.int(R.prop($r, 'qty')) - R.int(R.prop($r, 'costed_qty')))
              )
            )
          )
        },
      ]
    )
    if ($channel == null || $channel === '') {
      L1: for (const [k1, v1] of R.each(
        await Demo.addonCostByBucket($bid, $start, $end, $branchId, $bucket)
      )) {
        $key = k1
        $cost = v1
        $cogs = R.put($cogs, [$key], R.cp(R.add(R.at($cogs, $key) ?? 0, $cost)))
      }
      $entryBucket = $unit == null ? "'all'" : Demo.bucketSql('journal_entries.entry_date', $unit)
      await R.call(
        await R.call(
          R.call(
            R.call(Ledger.consignedCostLines($bid, $start, $end, $branchId), 'selectRaw', [
              '' +
                R.s($entryBucket) +
                ' as bucket, SUM(journal_lines.debit - journal_lines.credit) as cost',
            ]),
            'groupBy',
            ['bucket']
          ),
          'get',
          []
        ),
        'each',
        [
          ($r: any): any => {
            $cogs = R.put(
              $cogs,
              [R.s(R.prop($r, 'bucket'))],
              R.cp(R.add(R.at($cogs, R.s(R.prop($r, 'bucket'))) ?? 0, R.num(R.prop($r, 'cost'))))
            )
          },
        ]
      )
      await R.call(
        await R.call(
          R.call(
            R.call(BoutiqueInvoicePieces.cost($bid, $start, $end, $branchId), 'selectRaw', [
              '' +
                R.s($entryBucket) +
                ' as bucket, SUM(journal_lines.debit - journal_lines.credit) as cost',
            ]),
            'groupBy',
            ['bucket']
          ),
          'get',
          []
        ),
        'each',
        [
          ($r: any): any => {
            $cogs = R.put(
              $cogs,
              [R.s(R.prop($r, 'bucket'))],
              R.cp(R.add(R.at($cogs, R.s(R.prop($r, 'bucket'))) ?? 0, R.num(R.prop($r, 'cost'))))
            )
          },
        ]
      )
      await R.call(
        await R.call(
          R.call(
            R.call(InvoiceStock.cost($bid, $start, $end, $branchId), 'selectRaw', [
              '' +
                R.s($entryBucket) +
                ' as bucket, SUM(journal_lines.debit - journal_lines.credit) as cost',
            ]),
            'groupBy',
            ['bucket']
          ),
          'get',
          []
        ),
        'each',
        [
          ($r: any): any => {
            $cogs = R.put(
              $cogs,
              [R.s(R.prop($r, 'bucket'))],
              R.cp(R.add(R.at($cogs, R.s(R.prop($r, 'bucket'))) ?? 0, R.num(R.prop($r, 'cost'))))
            )
          },
        ]
      )
    }
    return $cogs
  }

  static async cogsFor(
    $bid: any,
    $start: any,
    $end: any = null,
    $branchId: any = null,
    $channel: any = null
  ): Promise<any> {
    $bid = R.int($bid)
    if ($branchId != null) $branchId = R.int($branchId)
    if ($channel != null) $channel = R.s($channel)
    return F.array_sum(await Demo.cogsByBucket($bid, $start, $end, $branchId, $channel))
  }

  static async currencyFor($businessId: any): Promise<any> {
    let $settings: any, $row: any, _t1: any, $cur: any, $code: any
    $businessId = R.int($businessId)
    $settings = R.call(
      await R.call(Setting.query().where('business_id', $businessId), 'pluck', ['value', 'key']),
      'all',
      []
    )
    $row = await R.call(
      R.call(Currency.query().where('business_id', $businessId), 'where', ['is_base', true]),
      'first',
      []
    )
    if (R.t($row)) {
      $cur = R.m(
        ['code', R.prop($row, 'code')],
        ['symbol', R.t((_t1 = R.prop($row, 'symbol'))) ? _t1 : R.prop($row, 'code')],
        ['rate', R.num(R.prop($row, 'rate'))],
        ['is_base', true]
      )
    } else {
      $code = F.strtoupper(F.trim(R.s(R.at($settings, 'currency') ?? '')))
      $code = R.t(F.preg_match('/^[A-Z]{3}$/', $code)) ? $code : 'OMR'
      $cur = R.m(
        ['code', $code],
        ['symbol', R.at(Demo.SYMBOLS, $code) ?? $code],
        ['rate', 1],
        ['is_base', true]
      )
    }
    return Demo.withFormat($cur, $settings)
  }

  static async currentBranchId(): Promise<any> {
    let $id: any
    $id = R.int(
      (await R.call(R.prop(F.request(), 'attributes'), 'get', [Demo.TILL_BRANCH])) ??
        F.session('current_branch')
    )
    if (R.cmp($id, 0) <= 0) {
      return null
    }
    return R.t(
      await R.call(
        R.call(Branch.query().whereKey($id), 'where', ['business_id', await Demo.bid()]),
        'exists',
        []
      )
    )
      ? $id
      : null
  }

  static async currentBranchName(): Promise<any> {
    let $id: any
    $id = await Demo.currentBranchId()
    if (!R.t($id)) {
      return F.__('كل الفروع')
    }
    return (
      (await R.call(
        R.call(Branch.query().where('id', $id), 'where', ['business_id', await Demo.bid()]),
        'value',
        ['name']
      )) ?? F.__('كل الفروع')
    )
  }

  static customerLabel($name: any): any {
    let $label: any
    if ($name != null) $name = R.s($name)
    $label = R.s($name)
    return $label === '' || $label === 'عميل نقدي' ? F.__('عميل نقدي') : $label
  }

  static async displayCurrency(): Promise<any> {
    let $code: any, $c: any, _t1: any
    if (Demo._displayCur != null && R.same(Demo._displayBid, await Demo.bid())) {
      return Demo._displayCur
    }
    Demo._displayBid = await Demo.bid()
    $code = F.session('display_currency')
    if (R.t($code)) {
      $c = await R.call(
        R.call(
          R.call(Currency.query().where('business_id', await Demo.bid()), 'where', ['code', $code]),
          'where',
          ['active', true]
        ),
        'first',
        []
      )
      if (R.t($c)) {
        return (Demo._displayCur = Demo.withFormat(
          R.m(
            ['code', R.prop($c, 'code')],
            ['symbol', R.t((_t1 = R.prop($c, 'symbol'))) ? _t1 : R.prop($c, 'code')],
            ['rate', R.num(R.prop($c, 'rate'))],
            ['is_base', R.t(R.prop($c, 'is_base'))]
          ),
          await Demo.businessSettings()
        ))
      }
    }
    return (Demo._displayCur = await Demo.baseCurrency())
  }

  static formatMoney($value: any, $cur: any): any {
    $value = R.num($value)
    return Money.format($value, $cur)
  }

  static async inventory(): Promise<any> {
    let $branchNames: any, $stocks: any, $books: any, $here: any, $worth: any
    $branchNames = await R.call(Branch.query().where('business_id', await Demo.bid()), 'pluck', [
      'name',
      'id',
    ])
    $stocks = R.call(
      await R.call(BranchStock.query().where('business_id', await Demo.bid()), 'get', []),
      'groupBy',
      ['product_id']
    )
    $books = await BranchStock.books(await Demo.bid())
    $here = await Demo.currentBranchId()
    $worth = ($p: any, $qty: any): any => {
      $qty = R.int($qty)
      return R.t(R.call($p, 'tracksStock', [])) && !R.t(R.prop($p, 'boutique_id'))
        ? F.round(R.num(R.prop($p, 'cost')) * R.num($qty), 3)
        : 0
    }
    return R.call(
      R.call(
        await R.call(
          R.call(Product.query().where('business_id', await Demo.bid()), 'orderBy', ['id']),
          'get',
          []
        ),
        'map',
        [
          ($p: any): any =>
            R.m(
              ['id', R.prop($p, 'id')],
              ['name', R.prop($p, 'name')],
              ['name_en', R.prop($p, 'name_en')],
              ['label', Demo.ln(R.prop($p, 'name'), R.prop($p, 'name_en'))],
              ['sku', R.prop($p, 'sku')],
              [
                'qty',
                R.t($here)
                  ? R.int(R.at(R.at($books, R.prop($p, 'id')), $here) ?? 0)
                  : R.prop($p, 'quantity'),
              ],
              ['totalQty', R.int(R.prop($p, 'quantity'))],
              ['min', R.prop($p, 'alert_qty')],
              [
                'status',
                R.t($here)
                  ? R.call($p, 'stockStatusAt', [
                      R.int(R.at(R.at($books, R.prop($p, 'id')), $here) ?? 0),
                    ])
                  : R.prop($p, 'stock_status'),
              ],
              ['cost', R.num(R.prop($p, 'cost'))],
              [
                'value',
                $worth(
                  $p,
                  R.t($here)
                    ? R.int(R.at(R.at($books, R.prop($p, 'id')), $here) ?? 0)
                    : R.int(R.prop($p, 'quantity'))
                ),
              ],
              ['totalValue', $worth($p, R.int(R.prop($p, 'quantity')))],
              ['tracked', R.call($p, 'tracksStock', [])],
              ['consigned', R.t(R.prop($p, 'boutique_id'))],
              ['updated', R.call(F.optional(R.prop($p, 'updated_at')), 'format', ['Y-m-d']) ?? '—'],
              [
                'branches',
                R.call(
                  R.call(
                    R.call(
                      R.call(R.at($stocks, R.prop($p, 'id')) ?? F.collect(), 'map', [
                        ($s: any): any =>
                          R.m(
                            ['name', R.at($branchNames, R.prop($s, 'branch_id')) ?? '—'],
                            ['qty', R.int(R.prop($s, 'quantity'))]
                          ),
                      ]),
                      'filter',
                      [($b: any): any => R.cmp(R.at($b, 'qty'), 0) > 0]
                    ),
                    'values',
                    []
                  ),
                  'all',
                  []
                ),
              ]
            ),
        ]
      ),
      'all',
      []
    )
  }

  static async invoices(): Promise<any> {
    return R.call(
      await R.call(
        await R.call(
          R.call(Invoice.query().with('business', 'plan'), 'orderByDesc', ['id']),
          'get',
          []
        ),
        'map',
        [
          async ($i: any) => {
            let _t1c1: any
            return R.m(
              ['id', R.prop($i, 'id')],
              ['number', R.prop($i, 'number')],
              ['business', R.prop(await R.prop($i, 'business'), 'name') ?? '—'],
              [
                'plan',
                R.prop(await R.prop($i, 'plan'), 'name') ??
                  (R.t((_t1c1 = await R.prop($i, 'note'))) ? _t1c1 : '—'),
              ],
              ['amount', R.num(R.prop($i, 'amount'))],
              ['date', R.call(F.optional(R.prop($i, 'issued_at')), 'format', ['Y-m-d']) ?? '—'],
              ['status', R.prop($i, 'status')]
            )
          },
        ]
      ),
      'all',
      []
    )
  }

  static ln($ar: any, $en: any): any {
    if ($ar != null) $ar = R.s($ar)
    if ($en != null) $en = R.s($en)
    return R.call(F.app(), 'getLocale', []) === 'en' && F.filled($en) ? $en : R.s($ar)
  }

  static methodLabel($key: any): any {
    $key = R.s($key)
    return F.__(R.at(R.m(['بطاقة', 'بطاقة (فيزا)']), $key) ?? $key)
  }

  static async money($value: any): Promise<any> {
    let $cur: any
    $cur = await Demo.displayCurrency()
    return Demo.formatMoney(R.num($value) * R.num(R.at($cur, 'rate')), $cur)
  }

  static async moneyBase($value: any): Promise<any> {
    return Demo.formatMoney(R.num($value), await Demo.baseCurrency())
  }

  static monthLabel($m: any): any {
    return R.call(F.app(), 'getLocale', []) === 'ar'
      ? R.at(Demo.AR_MONTHS, R.prop($m, 'month'))
      : R.call($m, 'translatedFormat', ['F'])
  }

  static async paymentBreakdown(
    $range: any = 'month',
    $channel: any = null,
    $branchId: any = null
  ): Promise<any> {
    let $rows: any, $grand: any
    if ($channel != null) $channel = R.s($channel)
    if ($branchId != null) $branchId = R.int($branchId)
    $rows = await R.call(
      R.call(
        R.call(
          R.call(
            SalesChannel.scope(
              R.call(
                R.call(Demo.period($range), 'bound', [
                  R.call(Order.query().where('business_id', await Demo.bid()), 'sold', []),
                  'ordered_at',
                ]),
                'when',
                [$branchId, ($q: any): any => R.call($q, 'where', ['branch_id', $branchId])]
              ),
              $channel
            ),
            'selectRaw',
            ['payment_method, SUM(total) as s, COUNT(*) as c']
          ),
          'groupBy',
          ['payment_method']
        ),
        'orderByDesc',
        ['s']
      ),
      'get',
      []
    )
    $grand = R.num(await R.call($rows, 'sum', ['s']))
    return R.call(
      R.call($rows, 'map', [
        ($r: any): any =>
          R.m(
            ['key', R.s(R.prop($r, 'payment_method'))],
            ['name', Demo.methodLabel(R.s(R.prop($r, 'payment_method')))],
            ['total', F.round(R.num(R.prop($r, 's')), 3)],
            ['count', R.int(R.prop($r, 'c'))],
            [
              'percent',
              R.cmp($grand, 0) > 0
                ? R.int(F.round(R.div(R.num(R.prop($r, 's')), R.num($grand)) * 100))
                : 0,
            ]
          ),
      ]),
      'all',
      []
    )
  }

  static async paymentDistribution(
    $range: any = 'month',
    $channel: any = null,
    $branchId: any = null
  ): Promise<any> {
    let $rows: any
    if ($channel != null) $channel = R.s($channel)
    if ($branchId != null) $branchId = R.int($branchId)
    $rows = await Demo.paymentBreakdown($range, $channel, $branchId)
    return R.m(
      ['labels', F.array_column($rows, 'name')],
      ['series', F.array_column($rows, 'total')]
    )
  }

  static async paymentMethods($range: any = 'month', $businessId: any = null): Promise<any> {
    let $bid: any, $income: any, $grand: any, $defs: any
    if ($businessId != null) $businessId = R.int($businessId)
    $bid = $businessId ?? (await Demo.bid())
    $income = R.call(Demo.period($range), 'bound', [
      R.call(R.call(Transaction.query().where('business_id', $bid), 'notCancelled', []), 'where', [
        'type',
        'دخل',
      ]),
      'occurred_at',
    ])
    $grand = F.max(0.001, R.num(await R.call(R.clone($income), 'sum', ['amount'])))
    $defs = R.l(
      R.m(['name', F.__('نقدي')], ['key', 'نقدي'], ['icon', 'banknote'], ['color', 'success']),
      R.m(
        ['name', F.__('تحويل بنكي')],
        ['key', 'تحويل بنكي'],
        ['icon', 'landmark'],
        ['color', 'info']
      ),
      R.m(
        ['name', F.__('بطاقة (فيزا)')],
        ['key', 'بطاقة'],
        ['icon', 'credit-card'],
        ['color', 'primary']
      )
    )
    return await F.array_map(async ($d: any) => {
      let $total: any, $count: any
      $total = R.num(
        await R.call(R.call(R.clone($income), 'where', ['method', R.at($d, 'key')]), 'sum', [
          'amount',
        ])
      )
      $count = await R.call(
        R.call(R.clone($income), 'where', ['method', R.at($d, 'key')]),
        'count',
        []
      )
      return F.array_merge(
        $d,
        R.m(
          ['total', $total],
          ['count', $count],
          ['percent', R.int(F.round(R.div(R.num($total), R.num($grand)) * 100))]
        )
      )
    }, $defs)
  }

  static period($range: any): any {
    return R.isA($range, 'App\\Support\\ReportingPeriod') ? $range : ReportingPeriod.preset($range)
  }

  static async planDistribution(): Promise<any> {
    let $rows: any
    $rows = await R.call(
      await R.call(
        await R.call(R.call(R.call(Business.query(), 'real', []), 'with', ['plan']), 'get', []),
        'groupBy',
        [async ($b: any) => R.prop(await R.prop($b, 'plan'), 'name') ?? F.__('بدون باقة')]
      ),
      'map',
      [async ($it: any) => await R.call($it, 'count', [])]
    )
    return R.m(
      ['labels', R.call(R.call($rows, 'keys', []), 'all', [])],
      ['series', R.call(R.call($rows, 'values', []), 'all', [])]
    )
  }

  static range($range: any, $fallback: any = 'month'): any {
    if ($range != null) $range = R.s($range)
    $fallback = R.s($fallback)
    return F.in_array($range, Demo.RANGES, true) ? $range : $fallback
  }

  static rangeLabel($range: any): any {
    let _t1: any, _t2: any, $name: any, $start: any
    if ($range != null) $range = R.s($range)
    ;((_t1 =
      ((_t2 = Demo.range($range)),
      _t2 === 'today'
        ? R.l(F.__('اليوم'), R.call(F.now(), 'startOfDay', []))
        : _t2 === 'week'
          ? R.l(F.__('هذا الأسبوع'), R.call(F.now(), 'startOfWeek', [Demo.WEEK_START]))
          : _t2 === 'year'
            ? R.l(F.__('هذه السنة'), R.call(F.now(), 'startOfYear', []))
            : _t2 === 'all'
              ? R.l(F.__('كل الفترات'), null)
              : R.l(F.__('هذا الشهر'), R.call(F.now(), 'startOfMonth', [])))),
      ($name = R.at(_t1, 0)),
      ($start = R.at(_t1, 1)),
      _t1)
    return R.t($start)
      ? R.s($name) +
          ' (' +
          R.s(R.call($start, 'format', ['Y-m-d'])) +
          ' — ' +
          R.s(R.call(F.now(), 'format', ['Y-m-d'])) +
          ')'
      : $name
  }

  static rangeStart($range: any): any {
    let _t1: any
    $range = R.s($range)
    return (
      (_t1 = $range),
      _t1 === 'today'
        ? R.call(F.now(), 'startOfDay', [])
        : _t1 === 'week'
          ? R.call(F.now(), 'startOfWeek', [Demo.WEEK_START])
          : _t1 === 'year'
            ? R.call(F.now(), 'startOfYear', [])
            : _t1 === 'month'
              ? R.call(F.now(), 'startOfMonth', [])
              : null
    )
  }

  static async reportSummary(
    $range: any = 'month',
    $channel: any = null,
    $branchId: any = null
  ): Promise<any> {
    let $bid: any,
      $period: any,
      $start: any,
      $end: any,
      $ordersQ: any,
      $byChannel: any,
      $sales: any,
      $tax: any,
      $netRevenue: any,
      $whole: any,
      $expenses: any,
      $cogs: any
    if ($channel != null) $channel = R.s($channel)
    if ($branchId != null) $branchId = R.int($branchId)
    $bid = await Demo.bid()
    $period = Demo.period($range)
    $start = R.prop($period, 'start')
    $end = R.prop($period, 'end')
    $ordersQ = SalesChannel.scope(
      R.call(
        R.call($period, 'bound', [
          R.call(Order.query().where('business_id', $bid), 'sold', []),
          'ordered_at',
        ]),
        'when',
        [$branchId, ($q: any): any => R.call($q, 'where', ['branch_id', $branchId])]
      ),
      $channel
    )
    $byChannel = $channel != null && $channel !== ''
    if (R.t($byChannel)) {
      $sales = R.num(await R.call(R.clone($ordersQ), 'sum', ['total']))
      $tax = R.num(await R.call(R.clone($ordersQ), 'sum', ['tax']))
      $netRevenue = R.num($sales) - R.num($tax)
    } else {
      $netRevenue = await Ledger.netRevenue($bid, $start, $end, $branchId)
      $tax = await Ledger.outputTax($bid, $start, $end, $branchId)
      $sales = F.round(
        R.add(R.add($netRevenue, $tax), await Ledger.boutiqueShares($bid, $start, $end, $branchId)),
        3
      )
    }
    $whole = !R.t($byChannel) && $branchId == null
    $expenses = R.t($whole) ? await Ledger.operatingExpenses($bid, $start, $end) : 0
    $cogs = await Demo.cogsFor($bid, $start, $end, $branchId, $channel)
    return R.m(
      ['sales', $sales],
      ['addons', R.at(await AddonSales.totals($ordersQ), 'revenue')],
      ['profit', F.round(R.num($netRevenue) - R.num($cogs) - R.num($expenses), 3)],
      ['profit_kind', R.t($whole) ? 'net' : 'gross'],
      ['net_revenue', F.round($netRevenue, 3)],
      ['cogs', F.round($cogs, 3)],
      ['expenses', $expenses],
      ['tax', $tax],
      ['products', await R.call(Product.query().where('business_id', $bid), 'count', [])],
      [
        'inventory_alerts',
        await R.call(
          R.call(Product.query().where('business_id', $bid), 'needsStockAlert', []),
          'count',
          []
        ),
      ],
      [
        'employees',
        await R.call(
          R.call(User.query().where('business_id', $bid), 'where', ['role', '!=', 'super_admin']),
          'count',
          []
        ),
      ],
      ['customers', await R.call(Customer.query().where('business_id', $bid), 'count', [])],
      [
        'payment_methods',
        R.int(
          await R.call(R.call(R.clone($ordersQ), 'distinct', ['payment_method']), 'count', [
            'payment_method',
          ])
        ),
      ]
    )
  }

  static async revenueSeries(): Promise<any> {
    return await Demo.yearSeries(
      Invoice.query().where('status', Billing.PAID),
      'issued_at',
      'SUM(amount)',
      R.call(R.call(F.now(), 'startOfYear', []), 'toDateString', []),
      R.call(R.call(F.now(), 'endOfYear', []), 'toDateString', [])
    )
  }

  static async salesTrend(
    $range: any = 'month',
    $channel: any = null,
    $branchId: any = null,
    $boutique: any = null
  ): Promise<any> {
    let $bid: any,
      $period: any,
      $driver: any,
      $bounded: any,
      $span: any,
      $last: any,
      _t1: any,
      _t2: any,
      $unit: any,
      $start: any,
      $end: any,
      $cutoff: any,
      _t3: any,
      _t4: any,
      $format: any,
      $rows: any,
      $sums: any,
      $counts: any,
      $at: any,
      $invoiced: any,
      $bucket: any,
      $sum: any,
      $through: any,
      $revenue: any,
      $taxes: any,
      $labels: any,
      $full: any,
      $data: any,
      $orders: any,
      $cursor: any,
      _t5: any,
      _t6: any,
      $key: any,
      $label: any,
      $detail: any,
      $future: any,
      _t7: any
    if ($channel != null) $channel = R.s($channel)
    if ($branchId != null) $branchId = R.int($branchId)
    $bid = await Demo.bid()
    $period = Demo.period($range)
    $range = R.call($period, 'range', []) ?? (R.prop($period, 'kind') === 'all' ? 'all' : null)
    $driver = R.call(DB.connection(), 'getDriverName', [])
    $bounded = $range == null
    $span = R.t($bounded)
      ? R.int(F.round(R.call(R.prop($period, 'start'), 'diffInDays', [R.prop($period, 'end')])))
      : 0
    $last = R.t($bounded) ? R.call(R.call(R.prop($period, 'end'), 'copy', []), 'subDay', []) : null
    ;((_t1 = R.t($bounded)
      ? R.cmp($span, 1) <= 0
        ? R.l(
            'hour',
            R.call(R.prop($period, 'start'), 'copy', []),
            R.call(R.call(R.prop($period, 'start'), 'copy', []), 'endOfDay', [])
          )
        : R.cmp($span, 62) <= 0
          ? R.l(
              'day',
              R.call(R.prop($period, 'start'), 'copy', []),
              R.call(R.call($last, 'copy', []), 'endOfDay', [])
            )
          : R.l(
              'month',
              R.call(R.call(R.prop($period, 'start'), 'copy', []), 'startOfMonth', []),
              R.call(R.call($last, 'copy', []), 'endOfMonth', [])
            )
      : ((_t2 = $range),
        _t2 === 'today'
          ? R.l('hour', R.call(F.now(), 'startOfDay', []), R.call(F.now(), 'endOfDay', []))
          : _t2 === 'week'
            ? R.l(
                'day',
                R.call(F.now(), 'startOfWeek', [Demo.WEEK_START]),
                R.call(F.now(), 'endOfWeek', [Demo.WEEK_END])
              )
            : _t2 === 'year'
              ? R.l('month', R.call(F.now(), 'startOfYear', []), R.call(F.now(), 'endOfYear', []))
              : _t2 === 'all'
                ? R.l(
                    'month',
                    R.call(
                      R.call(R.call(F.now(), 'copy', []), 'subMonths', [11]),
                      'startOfMonth',
                      []
                    ),
                    R.call(F.now(), 'endOfMonth', [])
                  )
                : R.l(
                    'day',
                    R.call(F.now(), 'startOfMonth', []),
                    R.call(F.now(), 'endOfMonth', [])
                  ))),
      ($unit = R.at(_t1, 0)),
      ($start = R.at(_t1, 1)),
      ($end = R.at(_t1, 2)),
      _t1)
    $cutoff = R.t(R.call($end, 'gt', [F.now()]))
      ? R.call(F.now(), 'copy', [])
      : R.call($end, 'copy', [])
    $format =
      ((_t3 = R.l($driver, $unit)),
      R.same(_t3, R.l('pgsql', 'hour'))
        ? "to_char(ordered_at, 'HH24')"
        : R.same(_t3, R.l('pgsql', 'day'))
          ? "to_char(ordered_at, 'YYYY-MM-DD')"
          : R.same(_t3, R.l('pgsql', 'month'))
            ? "to_char(ordered_at, 'YYYY-MM')"
            : R.same(_t3, R.l('mysql', 'hour')) || R.same(_t3, R.l('mariadb', 'hour'))
              ? "DATE_FORMAT(ordered_at, '%H')"
              : R.same(_t3, R.l('mysql', 'day')) || R.same(_t3, R.l('mariadb', 'day'))
                ? "DATE_FORMAT(ordered_at, '%Y-%m-%d')"
                : R.same(_t3, R.l('mysql', 'month')) || R.same(_t3, R.l('mariadb', 'month'))
                  ? "DATE_FORMAT(ordered_at, '%Y-%m')"
                  : ((_t4 = $unit),
                    _t4 === 'hour'
                      ? "strftime('%H', ordered_at)"
                      : _t4 === 'day'
                        ? "strftime('%Y-%m-%d', ordered_at)"
                        : "strftime('%Y-%m', ordered_at)"))
    $rows =
      $boutique == null
        ? await R.call(
            R.call(
              R.call(
                SalesChannel.scope(
                  R.call(
                    R.call(
                      R.call(Order.query().where('business_id', $bid), 'sold', []),
                      'whereBetween',
                      ['ordered_at', R.l($start, $cutoff)]
                    ),
                    'when',
                    [$branchId, ($q: any): any => R.call($q, 'where', ['branch_id', $branchId])]
                  ),
                  $channel
                ),
                'selectRaw',
                ['' + R.s($format) + ' as bucket, SUM(total) as s, COUNT(*) as c']
              ),
              'groupBy',
              ['bucket']
            ),
            'get',
            []
          )
        : await R.call(
            R.call(
              R.call(
                R.call(
                  Boutiques.soldLines($bid, $boutique, $start, $cutoff, $branchId, $channel),
                  'join',
                  ['orders', 'orders.id', '=', 'order_items.order_id']
                ),
                'selectRaw',
                [
                  '' +
                    R.s($format) +
                    ' as bucket, SUM(order_items.total) as s, COUNT(DISTINCT order_items.order_id) as c',
                ]
              ),
              'groupBy',
              ['bucket']
            ),
            'get',
            []
          )
    $sums = R.cp(await R.call($rows, 'pluck', ['s', 'bucket']))
    $counts = await R.call($rows, 'pluck', ['c', 'bucket'])
    if (R.isA($boutique, 'App\\Models\\Boutique') && ($channel == null || $channel === '')) {
      $at = F.str_replace(
        'ordered_at',
        $unit === 'hour' ? 'boutique_invoice_lines.issued_at' : 'customer_invoices.issued_at',
        $format
      )
      $invoiced = await R.call(
        await R.call(
          R.call(
            R.call(
              R.call(
                BoutiqueInvoiceDues.sold(
                  $bid,
                  R.int(R.prop($boutique, 'id')),
                  $start,
                  $cutoff,
                  $branchId
                ),
                'selectRaw',
                [
                  '' +
                    R.s($at) +
                    ' as bucket, SUM(boutique_invoice_lines.gross - boutique_invoice_lines.returned_gross) as s',
                ]
              ),
              'groupByRaw',
              [$at]
            ),
            'toBase',
            []
          ),
          'get',
          []
        ),
        'pluck',
        ['s', 'bucket']
      )
      $sums = R.cp(R.call($sums, 'map', [($v: any): any => R.num($v)]))
      L2: for (const [k2, v2] of R.each($invoiced)) {
        $bucket = k2
        $sum = v2
        $sums = R.put($sums, [$bucket], R.cp(R.add(R.at($sums, $bucket) ?? 0, R.num($sum))))
      }
    }
    if ($boutique == null && ($channel == null || $channel === '')) {
      $through = R.call(R.call(R.call($cutoff, 'copy', []), 'startOfDay', []), 'addDay', [])
      $revenue = await Ledger.creditByBucket(
        Ledger.revenueLines($bid, $start, $through, $branchId),
        $unit
      )
      $taxes = await Ledger.creditByBucket(
        Ledger.outputTaxLines($bid, $start, $through, $branchId),
        $unit
      )
      $sums = R.cp(
        R.call(F.collect(F.array_keys(R.add($revenue, $taxes))), 'mapWithKeys', [
          ($k: any): any => R.m([$k, R.add(R.at($revenue, $k) ?? 0, R.at($taxes, $k) ?? 0)]),
        ])
      )
    }
    $labels = R.l()
    $full = R.l()
    $data = R.l()
    $orders = R.l()
    $cursor = R.call($start, 'copy', [])
    L3: while (R.t(R.call($cursor, 'lte', [$end]))) {
      ;((_t5 =
        ((_t6 = $unit),
        _t6 === 'hour'
          ? R.l(
              R.call($cursor, 'format', ['H']),
              R.s(R.call($cursor, 'format', ['H'])) + ':00',
              R.s(R.call($cursor, 'format', ['H:00'])) +
                ' — ' +
                R.s(R.call($cursor, 'format', ['H'])) +
                ':59'
            )
          : _t6 === 'month'
            ? R.l(
                R.call($cursor, 'format', ['Y-m']),
                R.s(Demo.monthLabel($cursor)) +
                  R.s(
                    R.same(R.prop($start, 'year'), R.prop($end, 'year'))
                      ? ''
                      : ' ' + R.s(R.call($cursor, 'format', ['y']))
                  ),
                R.call($cursor, 'translatedFormat', ['F Y'])
              )
            : R.l(
                R.call($cursor, 'format', ['Y-m-d']),
                $range === 'week'
                  ? R.call($cursor, 'translatedFormat', ['D'])
                  : R.t($bounded) &&
                      !R.same(R.call($start, 'format', ['Y-m']), R.call($end, 'format', ['Y-m']))
                    ? R.call($cursor, 'format', ['j/n'])
                    : R.call($cursor, 'format', ['j']),
                R.call($cursor, 'translatedFormat', [R.t($bounded) ? 'l j F Y' : 'l j F'])
              ))),
        ($key = R.at(_t5, 0)),
        ($label = R.at(_t5, 1)),
        ($detail = R.at(_t5, 2)),
        _t5)
      $future = R.call($cursor, 'gt', [$cutoff])
      $labels = R.put($labels, [R.NEXT], R.cp($label))
      $full = R.put($full, [R.NEXT], R.cp($detail))
      $data = R.put(
        $data,
        [R.NEXT],
        R.cp(R.t($future) ? null : F.round(R.num(R.at($sums, $key) ?? 0), 3))
      )
      $orders = R.put(
        $orders,
        [R.NEXT],
        R.cp(R.t($future) ? null : R.int(R.at($counts, $key) ?? 0))
      )
      $cursor =
        ((_t7 = $unit),
        _t7 === 'hour'
          ? R.call($cursor, 'addHour', [])
          : _t7 === 'month'
            ? R.call($cursor, 'addMonthNoOverflow', [])
            : R.call($cursor, 'addDay', []))
    }
    return R.m(
      ['labels', R.cp($labels)],
      ['full', R.cp($full)],
      ['data', R.cp($data)],
      ['counts', R.cp($orders)],
      ['range', $range],
      ['unit', $unit]
    )
  }

  static async scopeName($perBranch: any): Promise<any> {
    $perBranch = R.t($perBranch)
    return R.t($perBranch) ? await Demo.currentBranchName() : F.__('كل الفروع')
  }

  static async superStats(): Promise<any> {
    let $mStart: any,
      $lmStart: any,
      $yStart: any,
      $lyStart: any,
      $total: any,
      $active: any,
      $realUsers: any,
      $users: any,
      $subscribed: any,
      $trialing: any,
      $bizNew: any,
      $bizNewLast: any,
      $activeNew: any,
      $activeNewLast: any,
      $usersNew: any,
      $usersNewLast: any,
      $subsNew: any,
      $subsNewLast: any,
      $mrrAt: any,
      $mrr: any,
      $mrrLast: any,
      $churned: any,
      $activeAtStart: any,
      $churnRate: any,
      $trialingAt: any,
      $trialingLast: any,
      $paid: any,
      $monthly: any,
      $monthlyLast: any,
      $yearly: any,
      $yearlyLast: any
    $mStart = R.call(F.now(), 'startOfMonth', [])
    $lmStart = R.call(R.call(F.now(), 'subMonthNoOverflow', []), 'startOfMonth', [])
    $yStart = R.call(F.now(), 'startOfYear', [])
    $lyStart = R.call(R.call(F.now(), 'subYear', []), 'startOfYear', [])
    $total = await R.call(R.call(Business.query(), 'real', []), 'count', [])
    $active = await R.call(
      R.call(R.call(Business.query(), 'real', []), 'where', ['status', 'نشط']),
      'count',
      []
    )
    $realUsers = (): any =>
      User.query().whereDoesntHave('business', ($w: any): any =>
        R.call($w, 'where', ['is_demo', true])
      )
    $users = await R.call($realUsers(), 'count', [])
    $subscribed = await R.call(R.call(Business.query(), 'subscribed', []), 'count', [])
    $trialing = await R.call(R.call(Business.query(), 'trialing', []), 'count', [])
    $bizNew = await R.call(
      R.call(R.call(Business.query(), 'real', []), 'where', ['starts_at', '>=', $mStart]),
      'count',
      []
    )
    $bizNewLast = await R.call(
      R.call(
        R.call(R.call(Business.query(), 'real', []), 'where', ['starts_at', '>=', $lmStart]),
        'where',
        ['starts_at', '<', $mStart]
      ),
      'count',
      []
    )
    $activeNew = await R.call(
      R.call(R.call(R.call(Business.query(), 'real', []), 'where', ['status', 'نشط']), 'where', [
        'starts_at',
        '>=',
        $mStart,
      ]),
      'count',
      []
    )
    $activeNewLast = await R.call(
      R.call(
        R.call(R.call(R.call(Business.query(), 'real', []), 'where', ['status', 'نشط']), 'where', [
          'starts_at',
          '>=',
          $lmStart,
        ]),
        'where',
        ['starts_at', '<', $mStart]
      ),
      'count',
      []
    )
    $usersNew = await R.call(
      R.call($realUsers(), 'where', ['created_at', '>=', $mStart]),
      'count',
      []
    )
    $usersNewLast = await R.call(
      R.call(R.call($realUsers(), 'where', ['created_at', '>=', $lmStart]), 'where', [
        'created_at',
        '<',
        $mStart,
      ]),
      'count',
      []
    )
    $subsNew = await R.call(
      R.call(R.call(Business.query(), 'subscribed', []), 'where', ['starts_at', '>=', $mStart]),
      'count',
      []
    )
    $subsNewLast = await R.call(
      R.call(
        R.call(R.call(Business.query(), 'subscribed', []), 'where', ['starts_at', '>=', $lmStart]),
        'where',
        ['starts_at', '<', $mStart]
      ),
      'count',
      []
    )
    $mrrAt = async ($moment: any) => {
      return R.num(
        await R.call(
          await R.call(
            R.call(
              R.call(Subscription.query().where('status', 'نشط'), 'where', [
                'starts_at',
                '<=',
                $moment,
              ]),
              'where',
              [
                ($q: any): any =>
                  R.call(R.call($q, 'whereNull', ['ends_at']), 'orWhere', [
                    'ends_at',
                    '>=',
                    $moment,
                  ]),
              ]
            ),
            'get',
            []
          ),
          'sum',
          [
            ($sub: any): any => {
              let $months: any
              $months =
                R.t(R.prop($sub, 'starts_at')) && R.t(R.prop($sub, 'ends_at'))
                  ? F.max(
                      1,
                      F.round(
                        R.div(
                          R.num(
                            R.call(R.prop($sub, 'starts_at'), 'diffInDays', [
                              R.prop($sub, 'ends_at'),
                            ])
                          ),
                          30
                        )
                      )
                    )
                  : 1
              return R.div(R.num(R.prop($sub, 'amount')), R.num($months))
            },
          ]
        )
      )
    }
    $mrr = await $mrrAt(F.now())
    $mrrLast = await $mrrAt($lmStart)
    $churned = await R.call(
      R.call(
        R.call(
          R.call(R.call(Business.query(), 'real', []), 'where', ['starts_at', '<', $mStart]),
          'where',
          [
            ($q: any): any =>
              R.call(R.call($q, 'whereIn', ['status', R.l('معطل', 'معطّل')]), 'orWhere', [
                'ends_at',
                '<',
                F.now(),
              ]),
          ]
        ),
        'where',
        ['updated_at', '>=', $mStart]
      ),
      'count',
      []
    )
    $activeAtStart = F.max(
      1,
      await R.call(
        R.call(R.call(Business.query(), 'real', []), 'where', ['starts_at', '<', $mStart]),
        'count',
        []
      )
    )
    $churnRate = F.round(R.div(R.num($churned), R.num($activeAtStart)) * 100)
    $trialingAt = async ($moment: any) =>
      await R.call(
        R.call(
          R.call(
            R.call(
              R.call(R.call(Business.query(), 'real', []), 'where', ['starts_at', '<=', $moment]),
              'where',
              [
                ($q: any): any =>
                  R.call(R.call($q, 'whereNull', ['ends_at']), 'orWhere', [
                    'ends_at',
                    '>=',
                    $moment,
                  ]),
              ]
            ),
            'whereNotIn',
            ['status', R.l('معطل', 'معطّل')]
          ),
          'whereNotExists',
          [
            ($q: any): any =>
              R.call(
                R.call(
                  R.call(
                    R.call(R.call($q, 'selectRaw', ['1']), 'from', ['invoices']),
                    'whereColumn',
                    ['invoices.business_id', 'businesses.id']
                  ),
                  'where',
                  ['invoices.status', 'مدفوعة']
                ),
                'where',
                ['invoices.issued_at', '<=', $moment]
              ),
          ]
        ),
        'count',
        []
      )
    $trialingLast = await $trialingAt($mStart)
    $paid = (): any => Invoice.query().where('status', 'مدفوعة')
    $monthly = R.num(
      await R.call(R.call($paid(), 'where', ['issued_at', '>=', $mStart]), 'sum', ['amount'])
    )
    $monthlyLast = R.num(
      await R.call(
        R.call(R.call($paid(), 'where', ['issued_at', '>=', $lmStart]), 'where', [
          'issued_at',
          '<',
          $mStart,
        ]),
        'sum',
        ['amount']
      )
    )
    $yearly = R.num(
      await R.call(R.call($paid(), 'where', ['issued_at', '>=', $yStart]), 'sum', ['amount'])
    )
    $yearlyLast = R.num(
      await R.call(R.call($paid(), 'whereBetween', ['issued_at', R.l($lyStart, $yStart)]), 'sum', [
        'amount',
      ])
    )
    return R.l(
      F.array_merge(
        R.m(
          ['label', F.__('إجمالي الشركات')],
          ['value', R.s($total)],
          ['icon', 'building-2'],
          ['color', 'primary']
        ),
        Demo.trend($bizNew, $bizNewLast)
      ),
      F.array_merge(
        R.m(
          ['label', F.__('الشركات النشطة')],
          ['value', R.s($active)],
          ['icon', 'circle-check'],
          ['color', 'success']
        ),
        Demo.trend($activeNew, $activeNewLast)
      ),
      F.array_merge(
        R.m(
          ['label', F.__('الإيراد الشهري المتكرّر')],
          ['value', await Demo.money($mrr)],
          ['icon', 'repeat'],
          ['color', 'primary']
        ),
        Demo.trend($mrr, $mrrLast)
      ),
      R.m(
        ['label', F.__('الفاقد هذا الشهر')],
        ['value', R.s($churned)],
        ['icon', 'user-minus'],
        ['trend', R.s(R.cmp($churned, 0) > 0 ? '−' : '') + R.s($churnRate) + '%'],
        ['up', $churned === 0],
        ['color', R.cmp($churned, 0) > 0 ? 'danger' : 'success']
      ),
      F.array_merge(
        R.m(
          ['label', F.__('المشتركون')],
          ['value', R.s($subscribed)],
          ['icon', 'badge-check'],
          ['color', 'success']
        ),
        Demo.trend($subsNew, $subsNewLast)
      ),
      F.array_merge(
        R.m(
          ['label', F.__('في التجربة')],
          ['value', R.s($trialing)],
          ['icon', 'hourglass'],
          ['color', R.cmp($trialing, 0) > 0 ? 'warning' : 'secondary']
        ),
        Demo.trend($trialing, $trialingLast)
      ),
      F.array_merge(
        R.m(
          ['label', F.__('المستخدمون')],
          ['value', R.s($users)],
          ['icon', 'users'],
          ['color', 'info']
        ),
        Demo.trend($usersNew, $usersNewLast)
      ),
      F.array_merge(
        R.m(
          ['label', F.__('الإيرادات الشهرية')],
          ['value', await Demo.money($monthly)],
          ['icon', 'wallet'],
          ['color', 'warning']
        ),
        Demo.trend($monthly, $monthlyLast)
      ),
      F.array_merge(
        R.m(
          ['label', F.__('الإيرادات السنوية')],
          ['value', await Demo.money($yearly)],
          ['icon', 'trending-up'],
          ['color', 'primary']
        ),
        Demo.trend($yearly, $yearlyLast)
      )
    )
  }

  static async suppliers(): Promise<any> {
    return R.call(
      await R.call(
        await R.call(
          R.call(
            R.call(Supplier.query().where('business_id', await Demo.bid()), 'withCount', [
              R.l('purchaseOrders', 'invoices'),
            ]),
            'orderBy',
            ['name']
          ),
          'get',
          []
        ),
        'map',
        [
          async ($s: any) =>
            R.m(
              ['id', R.prop($s, 'id')],
              ['name', R.prop($s, 'name')],
              ['name_en', R.prop($s, 'name_en')],
              ['label', Demo.ln(R.prop($s, 'name'), R.prop($s, 'name_en'))],
              ['phone', R.prop($s, 'phone')],
              ['email', R.prop($s, 'email')],
              ['contact', R.prop($s, 'contact_person')],
              ['notes', await R.prop($s, 'notes')],
              ['orders_count', R.prop($s, 'purchase_orders_count')],
              [
                'can_delete',
                R.prop($s, 'purchase_orders_count') === 0 && R.prop($s, 'invoices_count') === 0,
              ]
            ),
        ]
      ),
      'all',
      []
    )
  }

  static async topSellingProducts(
    $limit: any = 5,
    $range: any = 'month',
    $branchId: any = null,
    $channel: any = null,
    $boutique: any = null
  ): Promise<any> {
    let $bid: any, $period: any, $rows: any, $invoiced: any, $totalRev: any
    $limit = R.int($limit)
    if ($branchId != null) $branchId = R.int($branchId)
    if ($channel != null) $channel = R.s($channel)
    $bid = await Demo.bid()
    $period = Demo.period($range)
    $rows = await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                $boutique == null
                  ? OrderItem.query().whereHas('order', ($q: any): any =>
                      SalesChannel.scope(
                        R.call(
                          R.call($period, 'bound', [
                            R.call(R.call($q, 'where', ['business_id', $bid]), 'sold', []),
                            'ordered_at',
                          ]),
                          'when',
                          [
                            $branchId,
                            ($x: any): any => R.call($x, 'where', ['branch_id', $branchId]),
                          ]
                        ),
                        $channel
                      )
                    )
                  : Boutiques.soldLines(
                      $bid,
                      $boutique,
                      R.prop($period, 'start'),
                      R.call(
                        R.call(R.prop($period, 'end'), 'copy', [], true),
                        'subSecond',
                        [],
                        true
                      ),
                      $branchId,
                      $channel
                    ),
                'selectRaw',
                ['name, SUM(quantity) as sold, SUM(total) as revenue']
              ),
              'groupBy',
              ['name']
            ),
            'orderByDesc',
            ['revenue']
          ),
          'orderBy',
          ['name']
        ),
        'when',
        [
          !R.isA($boutique, 'App\\Models\\Boutique'),
          ($q: any): any => R.call($q, 'limit', [$limit]),
        ]
      ),
      'get',
      []
    )
    if (R.isA($boutique, 'App\\Models\\Boutique')) {
      $invoiced =
        $channel != null && $channel !== ''
          ? F.collect()
          : await R.call(
              R.call(
                R.call(
                  R.call(
                    BoutiqueInvoiceDues.sold(
                      $bid,
                      R.int(R.prop($boutique, 'id')),
                      R.prop($period, 'start'),
                      R.call(
                        R.call(R.prop($period, 'end'), 'copy', [], true),
                        'subSecond',
                        [],
                        true
                      ),
                      $branchId
                    ),
                    'selectRaw',
                    [
                      'boutique_invoice_lines.name, SUM(boutique_invoice_lines.quantity - returned_quantity) as sold, SUM(boutique_invoice_lines.gross - returned_gross) as revenue',
                    ]
                  ),
                  'groupBy',
                  ['boutique_invoice_lines.name']
                ),
                'toBase',
                []
              ),
              'get',
              []
            )
      $rows = R.call(
        R.call(
          R.call(
            await R.call(
              R.call(
                R.call(
                  F.collect(
                    R.call($rows, 'map', [
                      ($r: any): any =>
                        R.obj(
                          R.m(
                            ['name', R.prop($r, 'name')],
                            ['sold', R.num(R.prop($r, 'sold'))],
                            ['revenue', R.num(R.prop($r, 'revenue'))]
                          )
                        ),
                    ])
                  ),
                  'concat',
                  [$invoiced]
                ),
                'groupBy',
                ['name']
              ),
              'map',
              [
                async ($g: any, $name: any) =>
                  R.obj(
                    R.m(
                      ['name', R.s($name)],
                      [
                        'sold',
                        await R.call($g, 'sum', [($r: any): any => R.num(R.prop($r, 'sold'))]),
                      ],
                      [
                        'revenue',
                        await R.call($g, 'sum', [($r: any): any => R.num(R.prop($r, 'revenue'))]),
                      ]
                    )
                  ),
              ]
            ),
            'sortBy',
            [R.l(R.l('revenue', 'desc'), R.l('name', 'asc'))]
          ),
          'take',
          [$limit]
        ),
        'values',
        []
      )
    }
    $totalRev = R.num(await R.call($rows, 'sum', ['revenue']))
    return R.call(
      await R.call($rows, 'map', [
        async ($r: any) => {
          let $catId: any, $cat: any, $catName: any
          $catId = await R.call(
            R.call(Product.query().where('business_id', $bid), 'where', [
              'name',
              R.prop($r, 'name'),
            ]),
            'value',
            ['category_id']
          )
          $cat = R.t($catId)
            ? await R.call(Category.query().where('id', $catId), 'first', [R.l('name', 'name_en')])
            : null
          $catName = R.t($cat)
            ? CategoryName.display(
                R.prop($cat, 'name'),
                R.prop($cat, 'name_en'),
                R.call(F.app(), 'getLocale', [])
              )
            : '—'
          return R.m(
            ['name', R.prop($r, 'name')],
            ['cat', $catName],
            ['sold', R.int(R.prop($r, 'sold'))],
            ['revenue', F.round(R.num(R.prop($r, 'revenue')), 3)],
            [
              'pct',
              R.cmp($totalRev, 0) > 0
                ? R.s(F.round(R.div(R.num(R.prop($r, 'revenue')), R.num($totalRev)) * 100)) + '%'
                : '0%',
            ]
          )
        },
      ]),
      'all',
      []
    )
  }

  static trend($curr: any, $prev: any): any {
    let $pct: any, $up: any
    $curr = R.num($curr)
    $prev = R.num($prev)
    if (R.cmp($prev, 0) <= 0) {
      return R.m(
        ['trend', R.cmp($curr, $prev) > 0 ? '+100%' : R.cmp($curr, $prev) < 0 ? '−100%' : '0%'],
        ['up', R.cmp($curr, $prev) >= 0]
      )
    }
    $pct = R.div(R.num($curr) - R.num($prev), R.num($prev)) * 100
    $up = R.cmp($pct, 0) >= 0
    return R.m(['trend', R.s(R.t($up) ? '+' : '−') + R.s(F.round(F.abs($pct))) + '%'], ['up', $up])
  }

  static async vatSettings($businessId: any = null): Promise<any> {
    let $bid: any, $get: any
    if ($businessId != null) $businessId = R.int($businessId)
    $bid = $businessId ?? (await Demo.bid())
    $get = async ($k: any, $d: any) =>
      (await R.call(
        R.call(Setting.query().where('business_id', $bid), 'where', ['key', $k]),
        'value',
        ['value']
      )) ?? $d
    if (!R.t(await Vat.enabled($bid))) {
      return R.m(['rate', 0], ['number', ''])
    }
    return R.m(['rate', R.num(await $get('vat_rate', 5))], ['number', await $get('vat_number', '')])
  }

  static withFormat($cur: any, $settings: any): any {
    let $fallback: any, $set: any
    $fallback = F.in_array(R.at($cur, 'code'), R.l('OMR', 'KWD', 'BHD'), true) ? 3 : 2
    $set = R.at($settings, 'decimals') ?? null
    return R.add(
      $cur,
      R.m(
        ['decimals', $set == null || $set === '' ? $fallback : F.max(0, F.min(4, R.int($set)))],
        ['before', (R.at($settings, 'symbol_pos') ?? 'after') === 'before']
      )
    )
  }

  static yearMonths(): any {
    let $start: any
    $start = R.call(F.now(), 'startOfYear', [])
    return F.array_map(
      ($m: any): any => {
        $m = R.int($m)
        return R.call(R.call($start, 'copy', []), 'setMonth', [$m])
      },
      F.range(1, 12)
    )
  }

  static async yearSeries(
    $query: any,
    $column: any,
    $aggregate: any,
    $from: any,
    $to: any,
    $money: any = true
  ): Promise<any> {
    let _t1: any,
      $bucket: any,
      $values: any,
      $current: any,
      $labels: any,
      $data: any,
      $m: any,
      $v: any
    $column = R.s($column)
    $aggregate = R.s($aggregate)
    $money = R.t($money)
    $bucket =
      ((_t1 = R.call(DB.connection(), 'getDriverName', [])),
      _t1 === 'pgsql'
        ? '' + 'to_char(' + R.s($column) + ", 'YYYY-MM')"
        : _t1 === 'mysql' || _t1 === 'mariadb'
          ? '' + 'DATE_FORMAT(' + R.s($column) + ", '%Y-%m')"
          : '' + "strftime('%Y-%m', " + R.s($column) + ')')
    $values = await R.call(
      R.call(
        R.call(R.call($query, 'whereBetween', [$column, R.l($from, $to)]), 'selectRaw', [
          '' + R.s($bucket) + ' as bucket, ' + R.s($aggregate) + ' as v',
        ]),
        'groupBy',
        ['bucket']
      ),
      'pluck',
      ['v', 'bucket']
    )
    $current = R.call(F.now(), 'startOfMonth', [])
    $labels = R.l()
    $data = R.l()
    L4: for (const [, v4] of R.each(Demo.yearMonths())) {
      $m = v4
      $labels = R.put($labels, [R.NEXT], R.cp(Demo.monthLabel($m)))
      $v = R.at($values, R.call($m, 'format', ['Y-m'])) ?? 0
      $data = R.put(
        $data,
        [R.NEXT],
        R.cp(
          R.t(R.call($m, 'gt', [$current])) ? null : R.t($money) ? F.round(R.num($v), 3) : R.int($v)
        )
      )
    }
    return R.m(['labels', R.cp($labels)], ['data', R.cp($data)])
  }
}
R.register(Demo)
