// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { OrderStatus } from './OrderStatus.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Demo } from './Demo.js'
import { SalesChannel } from './SalesChannel.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { Search } from './Search.js'
import { ReportingPeriod } from './ReportingPeriod.js'
import { OrderPaymentState } from './OrderPaymentState.js'
import { R, F, DB, Carbon } from '../../runtime/index.js'

export class SalesRegister {
  static fqcn = 'App\\Support\\Lists\\SalesRegister'
  static get SOURCE_INVOICE(): any {
    return R.once(this, 'SOURCE_INVOICE', () => 'invoice')
  }
  static get PAYMENT_STATES(): any {
    return R.once(this, 'PAYMENT_STATES', () =>
      R.l(SalesRegister.PAID, SalesRegister.PARTIAL, SalesRegister.UNPAID, SalesRegister.VOID)
    )
  }
  static get PREP_STAGES(): any {
    return R.once(this, 'PREP_STAGES', () =>
      R.m(
        [
          'waiting',
          R.l(OrderStatus.PENDING, OrderStatus.CONFIRMED, SalesRegister.AWAITING_PAYMENT),
        ],
        ['active', R.l(OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.OUT_FOR_DELIVERY)],
        ['done', R.l(OrderStatus.DELIVERED, OrderStatus.PICKED_UP, OrderStatus.COMPLETED)],
        ['failed', R.l(OrderStatus.DELIVERY_FAILED, OrderStatus.CANCELLED)]
      )
    )
  }
  static get CANCELLED(): any {
    return R.once(this, 'CANCELLED', () => R.l(OrderStatus.CANCELLED, CustomerInvoice.CANCELLED))
  }
  static get PAY_CHUNK(): any {
    return R.once(this, 'PAY_CHUNK', () => 500)
  }
  static get PAID(): any {
    return R.once(this, 'PAID', () => 'مدفوع')
  }
  static get PARTIAL(): any {
    return R.once(this, 'PARTIAL', () => 'مدفوع جزئيًا')
  }
  static get UNPAID(): any {
    return R.once(this, 'UNPAID', () => 'غير مدفوع')
  }
  static get VOID(): any {
    return R.once(this, 'VOID', () => 'ملغى')
  }
  static get AWAITING_PAYMENT(): any {
    return R.once(this, 'AWAITING_PAYMENT', () => 'بانتظار السداد')
  }
  static get ORDER(): any {
    return R.once(this, 'ORDER', () => 'order')
  }
  static get INVOICE(): any {
    return R.once(this, 'INVOICE', () => 'invoice')
  }

  static async accounts($rows: any): Promise<any> {
    let $ids: any
    $ids = R.call(
      await R.call(R.call($rows, 'where', ['kind', SalesRegister.ORDER]), 'pluck', ['id']),
      'all',
      []
    )
    if (R.same($ids, R.l())) {
      return R.l()
    }
    return R.call(
      R.call(
        await R.call(
          R.call(
            await R.call(
              R.call(
                R.call(
                  R.call(DB.table('activity_logs'), 'where', [
                    'business_id',
                    R.int(
                      R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid())
                    ),
                  ]),
                  'where',
                  ['action', 'checkout']
                ),
                'whereNull',
                ['subject_type']
              ),
              'whereIn',
              ['subject_id', $ids]
            ),
            'orderBy',
            ['id']
          ),
          'get',
          [R.l('subject_id', 'user_id', 'user_name')]
        ),
        'mapWithKeys',
        [
          ($a: any): any =>
            R.m([
              R.int(R.prop($a, 'subject_id')),
              R.m(
                ['id', R.t(R.prop($a, 'user_id')) ? R.int(R.prop($a, 'user_id')) : null],
                ['name', R.prop($a, 'user_name')]
              ),
            ]),
        ]
      ),
      'all',
      []
    )
  }

  static bySeller($q: any, $seller: any): any {
    $seller = R.s($seller)
    if ($seller === 'website') {
      R.call($q, 'where', ['r.source', SalesChannel.WEBSITE])
    } else if ($seller === 'none') {
      R.call(R.call($q, 'whereNull', ['r.seller_id']), 'where', [
        'r.source',
        '!=',
        SalesChannel.WEBSITE,
      ])
    } else if (R.t(F.preg_match('/^\\d+$/', $seller))) {
      R.call($q, 'where', ['r.seller_id', R.int($seller)])
    }
  }

  static async coveredShares($orderIds: any): Promise<any> {
    let $invoiceIds: any,
      $pools: any,
      $members: any,
      $shares: any,
      $invoiceId: any,
      $orders: any,
      $credit: any,
      $paid: any,
      $o: any,
      $total: any,
      $c: any,
      $p: any
    $invoiceIds = R.call(
      R.call(
        R.call(
          R.call(DB.table('customer_invoice_orders as l'), 'join', [
            'customer_invoices',
            'customer_invoices.id',
            '=',
            'l.customer_invoice_id',
          ]),
          'whereIn',
          ['l.order_id', $orderIds]
        ),
        'where',
        ['customer_invoices.status', CustomerInvoice.ISSUED]
      ),
      'select',
      ['customer_invoices.id']
    )
    $pools = R.call(
      await R.call(
        R.call(R.call(DB.table('customer_invoices'), 'whereIn', ['id', $invoiceIds]), 'selectRaw', [
          'id, ' +
            R.s(CustomerInvoice.paidSql()) +
            ' as paid, (SELECT COALESCE(SUM(n.amount), 0) FROM customer_credit_notes n' +
            " WHERE n.customer_invoice_id = customer_invoices.id AND n.source = '" +
            R.s(CustomerInvoices.NOTE_MANUAL) +
            "') as credited",
        ]),
        'get',
        []
      ),
      'keyBy',
      ['id']
    )
    $members = await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(DB.table('customer_invoice_orders as l'), 'join', [
                'orders as o',
                'o.id',
                '=',
                'l.order_id',
              ]),
              'whereIn',
              ['l.customer_invoice_id', R.call(R.call($pools, 'keys', []), 'all', [])]
            ),
            'where',
            ['o.status', '!=', OrderStatus.CANCELLED]
          ),
          'orderBy',
          ['o.ordered_at']
        ),
        'orderBy',
        ['o.id']
      ),
      'get',
      [R.l('l.customer_invoice_id', 'o.id', 'o.total')]
    )
    $shares = R.l()
    L1: for (const [k1, v1] of R.each(R.call($members, 'groupBy', ['customer_invoice_id']))) {
      $invoiceId = k1
      $orders = v1
      $credit = R.num(R.prop(R.at($pools, $invoiceId), 'credited') ?? 0)
      $paid = R.num(R.prop(R.at($pools, $invoiceId), 'paid') ?? 0)
      L2: for (const [, v2] of R.each($orders)) {
        $o = v2
        $total = R.num(R.prop($o, 'total'))
        $c = F.min($credit, $total)
        $credit = R.num($credit) - R.num($c)
        $p = F.min($paid, R.num($total) - R.num($c))
        $paid = R.num($paid) - R.num($p)
        $shares = R.put(
          $shares,
          [R.int(R.prop($o, 'id'))],
          R.m(
            ['paid', F.round($p, 3)],
            ['credited', F.round($c, 3)],
            ['due', F.round(R.num($total) - R.num($c) - R.num($p), 3)]
          )
        )
      }
    }
    return $shares
  }

  static async customerRows($businessId: any, $customerId: any): Promise<any> {
    $businessId = R.int($businessId)
    $customerId = R.int($customerId)
    return R.call(
      await R.call(
        await R.call(
          SalesRegister.sorted(SalesRegister.forCustomer($businessId, $customerId)),
          'get',
          []
        ),
        'map',
        [async ($r: any) => await SalesRegister.row($r)]
      ),
      'all',
      []
    )
  }

  static async customerTotals($businessId: any, $customerId: any): Promise<any> {
    $businessId = R.int($businessId)
    $customerId = R.int($customerId)
    return await SalesRegister.sum(SalesRegister.forCustomer($businessId, $customerId))
  }

  static date($at: any, $withTime: any): any {
    $withTime = R.t($withTime)
    if (!R.t($at)) {
      return '—'
    }
    $at = Carbon.parse($at)
    return R.t($withTime) ? R.call($at, 'format', ['Y-m-d H:i']) : R.call($at, 'format', ['Y-m-d'])
  }

  static async filtered($request: any, $fixedSource: any = null): Promise<any> {
    let $bid: any,
      $branch: any,
      $period: any,
      $source: any,
      $parts: any,
      $union: any,
      $part: any,
      $q: any,
      $s: any,
      $like: any,
      $pay: any,
      $prep: any,
      _t1: any
    if ($fixedSource != null) $fixedSource = R.s($fixedSource)
    $bid = R.int(R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid()))
    $branch = await Demo.currentBranchId()
    $period = await SalesRegister.period($request)
    $source = SalesRegister.source($request, $fixedSource)
    $parts = R.l()
    if (!R.same($source, SalesRegister.SOURCE_INVOICE)) {
      $parts = R.put($parts, [R.NEXT], R.cp(SalesRegister.orders($bid, $branch, $period, $source)))
    }
    if ($source == null || R.same($source, SalesRegister.SOURCE_INVOICE)) {
      $parts = R.put($parts, [R.NEXT], R.cp(SalesRegister.invoices($bid, $branch, $period)))
    }
    $union = F.array_shift($parts)
    L3: for (const [, v3] of R.each($parts)) {
      $part = v3
      R.call($union, 'unionAll', [$part])
    }
    $q = R.call(DB.query(), 'fromSub', [$union, 'r'])
    if (R.t(($s = Search.term($request)))) {
      $like = Search.like()
      R.call($q, 'where', [
        ($w: any): any =>
          R.call(
            R.call(
              R.call(
                R.call($w, 'where', ['r.number', $like, '' + '%' + R.s($s) + '%']),
                'orWhere',
                ['r.customer', $like, '' + '%' + R.s($s) + '%']
              ),
              'orWhere',
              ['r.seller', $like, '' + '%' + R.s($s) + '%']
            ),
            'orWhere',
            ['r.cover_number', $like, '' + '%' + R.s($s) + '%']
          ),
      ])
    }
    SalesRegister.bySeller($q, R.s(R.call($request, 'query', ['seller', ''])))
    if (
      F.in_array(
        ($pay = R.s(R.call($request, 'query', ['payment_state', '']))),
        SalesRegister.PAYMENT_STATES,
        true
      )
    ) {
      R.call($q, 'where', ['r.pay_state', $pay])
    }
    $prep = R.s(R.call($request, 'query', ['prep', '']))
    if ($prep === 'none') {
      R.call($q, 'whereNull', ['r.prep'])
    } else if (R.at(SalesRegister.PREP_STAGES, $prep) != null) {
      R.call($q, 'whereIn', ['r.prep', R.at(SalesRegister.PREP_STAGES, $prep)])
    }
    ;((_t1 = R.s(R.call($request, 'query', ['state', '']))),
      _t1 === 'cancelled'
        ? R.call($q, 'whereIn', ['r.status', SalesRegister.CANCELLED])
        : _t1 === 'live'
          ? R.call($q, 'whereNotIn', ['r.status', SalesRegister.CANCELLED])
          : null)
    return $q
  }

  static forCustomer($businessId: any, $customerId: any): any {
    let $all: any
    $businessId = R.int($businessId)
    $customerId = R.int($customerId)
    $all = ReportingPeriod.all()
    return R.call(DB.query(), 'fromSub', [
      R.call(SalesRegister.orders($businessId, null, $all, null, $customerId), 'unionAll', [
        SalesRegister.invoices($businessId, null, $all, $customerId),
      ]),
      'r',
    ])
  }

  static invoices($bid: any, $branch: any, $period: any, $customer: any = null): any {
    let $issued: any, $out: any, $paid: any, $soldAt: any, $q: any
    $bid = R.int($bid)
    if ($branch != null) $branch = R.int($branch)
    if ($customer != null) $customer = R.int($customer)
    $issued = "customer_invoices.status = '" + R.s(CustomerInvoice.ISSUED) + "'"
    $out = CustomerInvoice.outstandingSql()
    $paid = CustomerInvoice.paidSql()
    $soldAt =
      R.call(DB.connection(), 'getDriverName', []) === 'pgsql'
        ? 'CAST(customer_invoices.issued_at AS timestamp)'
        : 'customer_invoices.issued_at'
    $q = R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(
                      R.call(DB.table('customer_invoices'), 'leftJoin', [
                        'customers as c',
                        'c.id',
                        '=',
                        'customer_invoices.customer_id',
                      ]),
                      'leftJoin',
                      ['users as u', 'u.id', '=', 'customer_invoices.created_by']
                    ),
                    'leftJoin',
                    ['branches as b', 'b.id', '=', 'customer_invoices.branch_id']
                  ),
                  'leftJoin',
                  [
                    'customer_invoice_preparations as p',
                    'p.customer_invoice_id',
                    '=',
                    'customer_invoices.id',
                  ]
                ),
                'where',
                ['customer_invoices.business_id', $bid]
              ),
              'where',
              ['customer_invoices.status', '!=', CustomerInvoice.DRAFT]
            ),
            'whereNotExists',
            [
              ($w: any): any =>
                R.call(
                  R.call(R.call($w, 'selectRaw', ['1']), 'from', ['customer_invoice_orders as l']),
                  'whereColumn',
                  ['l.customer_invoice_id', 'customer_invoices.id']
                ),
            ]
          ),
          'when',
          [$branch, ($w: any): any => R.call($w, 'where', ['customer_invoices.branch_id', $branch])]
        ),
        'when',
        [
          $customer != null,
          ($w: any): any => R.call($w, 'where', ['customer_invoices.customer_id', $customer]),
        ]
      ),
      'selectRaw',
      [
        F.implode(
          ', ',
          R.l(
            "'" + R.s(SalesRegister.INVOICE) + "' as kind",
            'customer_invoices.id as id',
            'customer_invoices.number as number',
            "'" + R.s(SalesRegister.SOURCE_INVOICE) + "' as source",
            'COALESCE(c.name, customer_invoices.customer_name) as customer',
            'customer_invoices.created_by as seller_id',
            'u.name as seller',
            'customer_invoices.branch_id as branch_id',
            'b.name as branch',
            '' + R.s($soldAt) + ' as sold_at',
            'customer_invoices.total as amount',
            'customer_invoices.status as status',
            'customer_invoices.id as cover_id',
            'customer_invoices.number as cover_number',
            '' +
              'CASE WHEN NOT (' +
              R.s($issued) +
              ") THEN '" +
              R.s(SalesRegister.VOID) +
              "'" +
              ('' + ' WHEN ' + R.s($out) + " <= 0.0005 THEN '") +
              R.s(SalesRegister.PAID) +
              "'" +
              ('' + ' WHEN ' + R.s($paid) + " > 0 THEN '") +
              R.s(SalesRegister.PARTIAL) +
              "' ELSE '" +
              R.s(SalesRegister.UNPAID) +
              "' END as pay_state",
            "CASE WHEN p.id IS NULL THEN NULL WHEN p.activated_at IS NULL THEN '" +
              R.s(SalesRegister.AWAITING_PAYMENT) +
              "' ELSE p.status END as prep",
            'p.id as prep_id',
            '' + 'CASE WHEN ' + R.s($issued) + ' THEN ' + R.s($paid) + ' ELSE 0 END as paid',
            '' +
              'CASE WHEN ' +
              R.s($issued) +
              ' AND ' +
              R.s($out) +
              ' > 0 THEN ' +
              R.s($out) +
              ' ELSE 0 END as due',
            '' +
              'CASE WHEN ' +
              R.s($issued) +
              ' THEN ' +
              R.s(CustomerInvoice.creditedSql()) +
              ' ELSE 0 END as credited',
            '' +
              'CASE WHEN ' +
              R.s($issued) +
              ' THEN ' +
              R.s(CustomerInvoice.debitedSql()) +
              ' ELSE 0 END as debited'
          )
        ),
      ]
    )
    return R.call($period, 'bound', [$q, 'customer_invoices.issued_at', true])
  }

  static orders($bid: any, $branch: any, $period: any, $source: any, $customer: any = null): any {
    let $issued: any, $cancelled: any, $live: any, $unpaid: any, $q: any
    $bid = R.int($bid)
    if ($branch != null) $branch = R.int($branch)
    if ($source != null) $source = R.s($source)
    if ($customer != null) $customer = R.int($customer)
    $issued = "'" + R.s(CustomerInvoice.ISSUED) + "'"
    $cancelled = "'" + R.s(OrderStatus.CANCELLED) + "'"
    $live = 'customer_invoices.status = ' + R.s($issued)
    $unpaid = "o.payment_status = 'غير مدفوع'"
    $q = R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(DB.table('orders as o'), 'leftJoin', [
                'customer_invoices',
                ($j: any): any =>
                  R.call($j, 'on', [
                    'customer_invoices.id',
                    '=',
                    DB.raw(
                      '(SELECT MIN(l.customer_invoice_id) FROM customer_invoice_orders l' +
                        ' JOIN customer_invoices x ON x.id = l.customer_invoice_id' +
                        " WHERE l.order_id = o.id AND x.status <> '" +
                        R.s(CustomerInvoice.CANCELLED) +
                        "')"
                    ),
                  ]),
              ]),
              'where',
              ['o.business_id', $bid]
            ),
            'where',
            ['o.is_held', false]
          ),
          'when',
          [$branch, ($w: any): any => R.call($w, 'where', ['o.branch_id', $branch])]
        ),
        'when',
        [$customer != null, ($w: any): any => R.call($w, 'where', ['o.customer_id', $customer])]
      ),
      'selectRaw',
      [
        F.implode(
          ', ',
          R.l(
            "'" + R.s(SalesRegister.ORDER) + "' as kind",
            'o.id as id',
            'o.number as number',
            "COALESCE(o.channel, '" + R.s(SalesChannel.UNKNOWN) + "') as source",
            'o.customer_name as customer',
            'o.user_id as seller_id',
            'o.employee_name as seller',
            'o.branch_id as branch_id',
            'o.branch as branch',
            'o.ordered_at as sold_at',
            'o.total as amount',
            'o.status as status',
            'customer_invoices.id as cover_id',
            'customer_invoices.number as cover_number',
            R.s(OrderPaymentState.stateSql()) + ' as pay_state',
            'CASE WHEN o.scheduled_for IS NULL AND o.fulfillment_type IS NULL THEN NULL ELSE o.status END as prep',
            'NULL as prep_id',
            '' +
              'CASE WHEN o.status = ' +
              R.s($cancelled) +
              ' THEN 0 WHEN ' +
              R.s($live) +
              ' THEN NULL' +
              ('' +
                ' WHEN ' +
                R.s($unpaid) +
                ' THEN 0 ELSE o.total - COALESCE(o.balance_due, 0) END as paid'),
            '' +
              'CASE WHEN o.status = ' +
              R.s($cancelled) +
              ' THEN 0 WHEN ' +
              R.s($live) +
              ' THEN NULL' +
              ('' +
                ' WHEN ' +
                R.s($unpaid) +
                ' THEN o.total ELSE COALESCE(o.balance_due, 0) END as due'),
            '' +
              'CASE WHEN ' +
              R.s($live) +
              ' AND o.status <> ' +
              R.s($cancelled) +
              ' THEN NULL ELSE 0 END as credited',
            '0 as debited'
          )
        ),
      ]
    )
    if ($source != null) {
      R.same($source, SalesChannel.UNKNOWN)
        ? R.call($q, 'whereNull', ['o.channel'])
        : R.call($q, 'where', ['o.channel', $source])
    }
    return R.call($period, 'bound', [$q, 'o.ordered_at'])
  }

  static async pays($rows: any): Promise<any> {
    let $bid: any, $orders: any, $invoices: any, $out: any, $id: any, $pay: any
    $bid = R.int(R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid()))
    $orders = R.call(
      R.call(
        await R.call(R.call($rows, 'where', ['kind', SalesRegister.ORDER]), 'pluck', ['id']),
        'map',
        [($id: any): any => R.int($id)]
      ),
      'all',
      []
    )
    $invoices = R.call(
      R.call(R.call($rows, 'where', ['kind', SalesRegister.INVOICE]), 'mapWithKeys', [
        ($r: any): any => R.m([R.int(R.prop($r, 'id')), R.s(R.prop($r, 'pay_state'))]),
      ]),
      'all',
      []
    )
    $out = R.l()
    L4: for (const [k4, v4] of R.each(await OrderPaymentState.forOrders($bid, $orders))) {
      $id = k4
      $pay = v4
      $out = R.put($out, [R.s(SalesRegister.ORDER) + ':' + R.s($id)], R.cp($pay))
    }
    L5: for (const [k5, v5] of R.each(await OrderPaymentState.forInvoices($invoices))) {
      $id = k5
      $pay = v5
      $out = R.put($out, [R.s(SalesRegister.INVOICE) + ':' + R.s($id)], R.cp($pay))
    }
    return $out
  }

  static async period($request: any): Promise<any> {
    return await ReportingPeriod.fromQuery(
      R.call($request, 'query', []),
      ReportingPeriod.all(),
      R.l('dates')
    )
  }

  static async query($request: any, $fixedSource: any = null): Promise<any> {
    if ($fixedSource != null) $fixedSource = R.s($fixedSource)
    return SalesRegister.sorted(await SalesRegister.filtered($request, $fixedSource))
  }

  static async row($r: any, $accounts: any = R.l(), $pays: any = R.l()): Promise<any> {
    let $order: any, $account: any, _t1: any, _t2: any
    $order = R.same(R.prop($r, 'kind'), SalesRegister.ORDER)
    $account = R.t($order) ? (R.at($accounts, R.int(R.prop($r, 'id'))) ?? null) : null
    return R.m(
      ['key', R.s(R.prop($r, 'kind')) + ':' + R.s(R.prop($r, 'id'))],
      ['kind', R.prop($r, 'kind')],
      ['id', R.int(R.prop($r, 'id'))],
      ['number', R.prop($r, 'number')],
      ['type', SalesRegister.typeLabel($r)],
      ['source', R.prop($r, 'source')],
      [
        'source_label',
        R.t($order)
          ? SalesChannel.label(
              R.same(R.prop($r, 'source'), SalesChannel.UNKNOWN) ? null : R.prop($r, 'source')
            )
          : 'فاتورة عميل',
      ],
      [
        'customer',
        R.t($order)
          ? Demo.customerLabel(await R.prop($r, 'customer'))
          : R.t((_t1 = await R.prop($r, 'customer')))
            ? _t1
            : '—',
      ],
      [
        'seller_kind',
        R.same(R.prop($r, 'source'), SalesChannel.WEBSITE)
          ? 'website'
          : F.filled(R.prop($r, 'seller'))
            ? 'person'
            : 'unknown',
      ],
      [
        'seller',
        !R.same(R.prop($r, 'source'), SalesChannel.WEBSITE) && F.filled(R.prop($r, 'seller'))
          ? R.s(R.prop($r, 'seller'))
          : null,
      ],
      ['seller_id', R.t(R.prop($r, 'seller_id')) ? R.int(R.prop($r, 'seller_id')) : null],
      [
        'account',
        R.t($account) &&
        R.at($account, 'id') != null &&
        !R.same(
          R.at($account, 'id'),
          R.t(R.prop($r, 'seller_id')) ? R.int(R.prop($r, 'seller_id')) : null
        )
          ? R.at($account, 'name')
          : null,
      ],
      ['branch', R.t((_t2 = await R.prop($r, 'branch'))) ? _t2 : null],
      ['date', SalesRegister.date(R.prop($r, 'sold_at'), $order)],
      ['amount', F.round(R.num(R.prop($r, 'amount')), 3)],
      [
        'credited',
        R.prop($r, 'credited') != null ? F.round(R.num(R.prop($r, 'credited')), 3) : null,
      ],
      R.spread(
        F.round(R.num(R.prop($r, 'debited') ?? 0), 3) > 0
          ? R.m(['debited', F.round(R.num(R.prop($r, 'debited')), 3)])
          : R.l()
      ),
      ['pay_state', R.prop($r, 'pay_state')],
      ['pay', R.at($pays, R.s(R.prop($r, 'kind')) + ':' + R.s(R.prop($r, 'id'))) ?? null],
      [
        'cover',
        R.t($order) && R.t(R.prop($r, 'cover_id'))
          ? R.m(['id', R.int(R.prop($r, 'cover_id'))], ['number', R.prop($r, 'cover_number')])
          : null,
      ],
      ['prep', R.prop($r, 'prep')],
      ['prep_stage', SalesRegister.stage(R.prop($r, 'prep'))],
      ['status', R.prop($r, 'status')],
      ['cancelled', F.in_array(R.prop($r, 'status'), SalesRegister.CANCELLED, true)],
      ['prep_id', R.t(R.prop($r, 'prep_id')) ? R.int(R.prop($r, 'prep_id')) : null]
    )
  }

  static async rows($request: any, $fixedSource: any = null): Promise<any> {
    let $rows: any, $accounts: any, $pays: any, $chunk: any
    if ($fixedSource != null) $fixedSource = R.s($fixedSource)
    $rows = await R.call(await SalesRegister.query($request, $fixedSource), 'get', [])
    $accounts = await SalesRegister.accounts($rows)
    $pays = R.l()
    L6: for (const [, v6] of R.each(await R.call($rows, 'chunk', [SalesRegister.PAY_CHUNK]))) {
      $chunk = v6
      $pays = R.add($pays, await SalesRegister.pays($chunk))
    }
    return R.call(
      await R.call($rows, 'map', [
        (
          ($pays: any): any =>
          async ($r: any) =>
            await SalesRegister.row($r, $accounts, R.cp($pays))
        )(R.cp($pays)),
      ]),
      'all',
      []
    )
  }

  static sorted($q: any): any {
    return R.call(
      R.call(R.call($q, 'orderByDesc', ['r.sold_at']), 'orderBy', ['r.kind']),
      'orderByDesc',
      ['r.id']
    )
  }

  static source($request: any, $fixed: any = null): any {
    let $source: any
    if ($fixed != null) $fixed = R.s($fixed)
    $source = $fixed ?? R.s(R.call($request, 'query', ['source', '']))
    return F.in_array(
      $source,
      R.l(
        SalesChannel.POS,
        SalesChannel.WEBSITE,
        SalesChannel.UNKNOWN,
        SalesRegister.SOURCE_INVOICE
      ),
      true
    )
      ? $source
      : null
  }

  static stage($prep: any): any {
    let $stage: any, $statuses: any
    if ($prep != null) $prep = R.s($prep)
    if ($prep == null) {
      return 'none'
    }
    L7: for (const [k7, v7] of R.each(SalesRegister.PREP_STAGES)) {
      $stage = k7
      $statuses = v7
      if (F.in_array($prep, $statuses, true)) {
        return $stage
      }
    }
    return 'waiting'
  }

  static async sum($base: any): Promise<any> {
    let $void: any,
      $agg: any,
      $covered: any,
      $shares: any,
      $credited: any,
      $paid: any,
      $due: any,
      $bySource: any,
      $key: any,
      $door: any,
      $groups: any,
      $g: any,
      $orderId: any,
      $share: any,
      $v: any,
      $sales: any,
      $live: any
    $void = F.implode(
      ', ',
      F.array_map(($s: any): any => '' + "'" + R.s($s) + "'", SalesRegister.CANCELLED)
    )
    $agg = await R.call(
      R.call(R.clone($base), 'selectRaw', [
        F.implode(
          ', ',
          R.l(
            'COUNT(*) as n',
            '' +
              'SUM(CASE WHEN r.status IN (' +
              R.s($void) +
              ') THEN 0 ELSE r.amount END) as gross',
            'SUM(COALESCE(r.credited, 0)) as credited',
            'SUM(COALESCE(r.debited, 0)) as debited',
            'SUM(COALESCE(r.paid, 0)) as paid',
            'SUM(COALESCE(r.due, 0)) as due',
            '' + 'SUM(CASE WHEN r.status IN (' + R.s($void) + ') THEN 1 ELSE 0 END) as voided'
          )
        ),
      ]),
      'first',
      []
    )
    $covered = R.call(
      await R.call(
        R.call(
          R.call(R.call(R.clone($base), 'where', ['r.kind', SalesRegister.ORDER]), 'whereNull', [
            'r.paid',
          ]),
          'whereNotIn',
          ['r.status', SalesRegister.CANCELLED]
        ),
        'pluck',
        ['r.source', 'r.id']
      ),
      'mapWithKeys',
      [($source: any, $id: any): any => R.m([R.int($id), R.s($source)])]
    )
    $shares = R.t(R.call($covered, 'isEmpty', []))
      ? R.l()
      : await SalesRegister.coveredShares(
          R.call(
            R.call(R.call(R.clone($base), 'where', ['r.kind', SalesRegister.ORDER]), 'whereNull', [
              'r.paid',
            ]),
            'select',
            ['r.id']
          )
        )
    $credited = R.num(R.prop($agg, 'credited') ?? 0)
    $paid = R.num(R.prop($agg, 'paid') ?? 0)
    $due = R.num(R.prop($agg, 'due') ?? 0)
    $bySource = R.l()
    L8: for (const [, v8] of R.each(
      R.l(
        SalesChannel.POS,
        SalesChannel.WEBSITE,
        SalesRegister.SOURCE_INVOICE,
        SalesChannel.UNKNOWN
      )
    )) {
      $key = v8
      $bySource = R.put($bySource, [$key], R.m(['count', 0], ['sales', 0]))
    }
    $door = (
      ($bySource: any): any =>
      ($source: any): any => {
        $source = R.s($source)
        return R.at($bySource, $source) != null ? $source : SalesChannel.UNKNOWN
      }
    )(R.cp($bySource))
    $groups = await R.call(
      R.call(R.call(R.clone($base), 'groupBy', ['r.source']), 'selectRaw', [
        F.implode(
          ', ',
          R.l(
            'r.source as source',
            'SUM(CASE WHEN r.status IN (' + R.s($void) + ') THEN 0 ELSE 1 END) as live',
            '' +
              'SUM(CASE WHEN r.status IN (' +
              R.s($void) +
              ') THEN 0 ELSE r.amount END) as gross',
            'SUM(COALESCE(r.credited, 0)) as credited',
            'SUM(COALESCE(r.debited, 0)) as debited'
          )
        ),
      ]),
      'get',
      []
    )
    L9: for (const [, v9] of R.each($groups)) {
      $g = v9
      $key = $door(R.s(R.prop($g, 'source')))
      $bySource = R.put(
        $bySource,
        [$key, 'count'],
        R.add(R.at(R.at($bySource, $key), 'count'), R.int(R.prop($g, 'live')))
      )
      $bySource = R.put(
        $bySource,
        [$key, 'sales'],
        R.add(
          R.at(R.at($bySource, $key), 'sales'),
          R.num(R.prop($g, 'gross')) - R.num(R.prop($g, 'credited')) + R.num(R.prop($g, 'debited'))
        )
      )
    }
    L10: for (const [k10, v10] of R.each($shares)) {
      $orderId = k10
      $share = v10
      if (R.t(R.call($covered, 'has', [$orderId]))) {
        $credited = R.add($credited, R.at($share, 'credited'))
        $paid = R.add($paid, R.at($share, 'paid'))
        $due = R.add($due, R.at($share, 'due'))
        $bySource = R.put(
          $bySource,
          [$door(R.at($covered, $orderId)), 'sales'],
          R.num(R.at(R.at($bySource, $door(R.at($covered, $orderId))), 'sales')) -
            R.num(R.at($share, 'credited'))
        )
      }
    }
    L11: for (const [k11, v11] of R.each($bySource)) {
      $key = k11
      $v = v11
      $bySource = R.put($bySource, [$key, 'sales'], R.cp(F.round(R.at($v, 'sales'), 3)))
    }
    $sales = F.round(
      R.num(R.prop($agg, 'gross') ?? 0) - R.num($credited) + R.num(R.prop($agg, 'debited') ?? 0),
      3
    )
    $live = R.int(R.prop($agg, 'n') ?? 0) - R.int(R.prop($agg, 'voided') ?? 0)
    return R.m(
      ['count', R.int(R.prop($agg, 'n') ?? 0)],
      ['live_count', $live],
      ['average', R.cmp($live, 0) > 0 ? F.round(R.div(R.num($sales), R.num($live)), 3) : 0],
      ['by_source', R.cp($bySource)],
      ['sales', $sales],
      ['collected', F.round(R.cp($paid), 3)],
      ['outstanding', F.round(R.cp($due), 3)],
      ['cancelled', R.int(R.prop($agg, 'voided') ?? 0)]
    )
  }

  static async totals($request: any, $fixedSource: any = null): Promise<any> {
    if ($fixedSource != null) $fixedSource = R.s($fixedSource)
    return await SalesRegister.sum(await SalesRegister.filtered($request, $fixedSource))
  }

  static typeLabel($r: any): any {
    let _t1: any
    if (R.same(R.prop($r, 'kind'), SalesRegister.INVOICE)) {
      return 'فاتورة عميل'
    }
    return (
      (_t1 = R.prop($r, 'source')),
      R.same(_t1, SalesChannel.POS)
        ? 'بيع نقطة البيع'
        : R.same(_t1, SalesChannel.WEBSITE)
          ? 'طلب موقع'
          : 'طلب بيع'
    )
  }
}
R.register(SalesRegister)
