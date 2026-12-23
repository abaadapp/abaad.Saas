// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { SaleCells } from './SaleCells.js'
import { Search } from './Search.js'
import { ListFilters } from './ListFilters.js'
import { CustomerPaymentLink } from './CustomerPaymentLink.js'
import { Sort } from './Sort.js'
import { PaymobRefunds } from './PaymobRefunds.js'
import { R, F, DB, Carbon } from '../../render/runtime.js'

export class PaidLinksList {
  static fqcn = 'App\\Support\\Lists\\PaidLinksList'
  static get SOURCE(): any {
    return R.once(this, 'SOURCE', () => 'payment_link')
  }
  static get SORTS(): any {
    return R.once(this, 'SORTS', () =>
      R.m(['id', 'p.number'], ['customer', 'c.name'], ['total', 'l.amount'], ['date', 'l.paid_at'])
    )
  }
  static get INVOICE(): any {
    return R.once(this, 'INVOICE', () => 'تحصيل فاتورة')
  }
  static get STANDALONE(): any {
    return R.once(this, 'STANDALONE', () => 'تحصيل عبر رابط دفع')
  }

  static branchOf($invoiceBranch: any, $ctx: any): any {
    let $fromOrders: any
    if ($invoiceBranch != null) $invoiceBranch = R.s($invoiceBranch)
    $fromOrders = R.at($ctx, 'order_branches') ?? R.l()
    return F.count($fromOrders) > 1
      ? R.l(F.__('فروع متعددة'), $fromOrders)
      : F.filled($invoiceBranch)
        ? R.l($invoiceBranch, R.l())
        : F.filled(R.at(R.at($ctx, 'prep'), 'branch') ?? null)
          ? R.l(R.at(R.at($ctx, 'prep'), 'branch'), R.l())
          : F.count($fromOrders) === 1
            ? R.l(R.at($fromOrders, 0), R.l())
            : R.l(null, R.l())
  }

  static chosen($request: any): any {
    return R.same(R.call($request, 'query', ['channel']), PaidLinksList.SOURCE)
  }

  static columns($q: any): any {
    return R.call(
      R.call($q, 'leftJoin', [
        'branches as b',
        ($j: any): any =>
          R.call(R.call($j, 'on', ['b.id', '=', 'i.branch_id']), 'on', [
            'b.business_id',
            '=',
            'l.business_id',
          ]),
      ]),
      'select',
      [
        R.l(
          'l.id',
          'l.reference',
          'l.provider_transaction_id',
          'l.amount',
          'l.paid_at',
          'l.meta',
          'l.description',
          'l.customer_invoice_id',
          'i.number as invoice_number',
          'b.name as branch_name',
          'p.id as payment_id',
          'p.number as payment_number',
          'c.name as customer_name',
          'u.name as creator_name'
        ),
      ]
    )
  }

  static async context($rows: any): Promise<any> {
    let $ids: any,
      $bid: any,
      $out: any,
      $orders: any,
      $o: any,
      $at: any,
      $handover: any,
      $product: any,
      $items: any,
      $i: any,
      $preps: any,
      $p: any
    $ids = R.call(
      R.call(
        R.call(
          R.call(
            R.call(await R.call(F.collect($rows), 'pluck', ['customer_invoice_id']), 'filter', []),
            'map',
            [($id: any): any => R.int($id)]
          ),
          'unique',
          []
        ),
        'values',
        []
      ),
      'all',
      []
    )
    if (R.same($ids, R.l())) {
      return R.l()
    }
    $bid = R.int(R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid()))
    $out = R.cp(
      await F.array_fill_keys(
        $ids,
        R.m(['orders', R.l()], ['order_branches', R.l()], ['schedules', R.l()])
      )
    )
    $orders = await R.call(
      R.call(
        R.call(
          await R.call(
            R.call(
              R.call(DB.table('customer_invoice_orders as x'), 'join', [
                'orders as o',
                'o.id',
                '=',
                'x.order_id',
              ]),
              'join',
              [
                'customer_invoices as ci',
                ($j: any): any =>
                  R.call(R.call($j, 'on', ['ci.id', '=', 'x.customer_invoice_id']), 'on', [
                    'ci.business_id',
                    '=',
                    'o.business_id',
                  ]),
              ]
            ),
            'whereIn',
            ['x.customer_invoice_id', $ids]
          ),
          'where',
          ['o.business_id', $bid]
        ),
        'orderBy',
        ['o.id']
      ),
      'get',
      [
        R.l(
          'x.customer_invoice_id',
          'o.number',
          'o.branch',
          'o.fulfillment_type',
          'o.scheduled_for',
          'o.scheduled_until'
        ),
      ]
    )
    L1: for (const [, v1] of R.each($orders)) {
      $o = v1
      $at = R.ref($out, R.int(R.prop($o, 'customer_invoice_id')))
      $at = R.put($at, ['orders', R.NEXT], R.s(R.prop($o, 'number')))
      if (
        F.filled(await R.prop($o, 'branch')) &&
        !F.in_array(R.s(await R.prop($o, 'branch')), R.at($at, 'order_branches'), true)
      ) {
        $at = R.put($at, ['order_branches', R.NEXT], R.s(await R.prop($o, 'branch')))
      }
      $handover = SaleCells.handover(
        R.prop($o, 'fulfillment_type'),
        R.prop($o, 'scheduled_for') != null ? Carbon.parse(R.prop($o, 'scheduled_for')) : null,
        R.prop($o, 'scheduled_until') != null ? Carbon.parse(R.prop($o, 'scheduled_until')) : null
      )
      if ($handover != null) {
        $at = R.put(
          $at,
          ['schedules', R.NEXT],
          R.cp(R.add($handover, R.m(['order', R.s(R.prop($o, 'number'))])))
        )
      }
      $at = undefined
    }
    $product = 't.addon_id IS NULL AND t.parent_item_id IS NULL'
    $items = await R.call(
      R.call(
        R.call(
          await R.call(
            R.call(
              R.call(DB.table('customer_invoice_items as t'), 'join', [
                'customer_invoices as ci',
                'ci.id',
                '=',
                't.customer_invoice_id',
              ]),
              'where',
              ['ci.business_id', $bid]
            ),
            'whereIn',
            ['t.customer_invoice_id', $ids]
          ),
          'groupBy',
          ['t.customer_invoice_id']
        ),
        'selectRaw',
        [
          '' +
            't.customer_invoice_id, SUM(CASE WHEN ' +
            R.s($product) +
            ' THEN 1 ELSE 0 END) AS product_lines, ' +
            ('' + 'SUM(CASE WHEN ' + R.s($product) + ' THEN t.quantity ELSE 0 END) AS pieces, ') +
            ('' + 'SUM(CASE WHEN ' + R.s($product) + ' THEN 0 ELSE 1 END) AS addon_lines'),
        ]
      ),
      'get',
      []
    )
    L2: for (const [, v2] of R.each($items)) {
      $i = v2
      $out = R.put(
        $out,
        [R.int(R.prop($i, 'customer_invoice_id')), 'products'],
        R.m(
          ['lines', R.int(R.prop($i, 'product_lines'))],
          ['pieces', R.num(R.prop($i, 'pieces'))],
          ['addons', R.int(R.prop($i, 'addon_lines'))]
        )
      )
    }
    $preps = await R.call(
      await R.call(
        R.call(
          R.call(DB.table('customer_invoice_preparations as r'), 'leftJoin', [
            'branches as b',
            ($j: any): any =>
              R.call(R.call($j, 'on', ['b.id', '=', 'r.branch_id']), 'on', [
                'b.business_id',
                '=',
                'r.business_id',
              ]),
          ]),
          'where',
          ['r.business_id', $bid]
        ),
        'whereIn',
        ['r.customer_invoice_id', $ids]
      ),
      'get',
      [
        R.l(
          'r.customer_invoice_id',
          'r.fulfillment_type',
          'r.scheduled_for',
          'b.name as branch_name'
        ),
      ]
    )
    L3: for (const [, v3] of R.each($preps)) {
      $p = v3
      $out = R.put(
        $out,
        [R.int(R.prop($p, 'customer_invoice_id')), 'prep'],
        R.m(
          ['branch', R.prop($p, 'branch_name')],
          [
            'handover',
            SaleCells.handover(
              R.prop($p, 'fulfillment_type'),
              R.prop($p, 'scheduled_for') != null ? Carbon.parse(R.prop($p, 'scheduled_for')) : null
            ),
          ]
        )
      )
    }
    return $out
  }

  static async detail($id: any): Promise<any> {
    let $r: any
    $id = R.int($id)
    $r = await R.call(
      R.call(
        PaidLinksList.columns(
          PaidLinksList.paid(
            R.int(R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid()))
          )
        ),
        'where',
        ['l.id', $id]
      ),
      'first',
      []
    )
    if ($r == null) {
      return null
    }
    return R.add(
      await PaidLinksList.row($r, await PaidLinksList.context(F.collect(R.l($r)))),
      R.m(['link_reference', R.prop($r, 'reference')], ['description', R.prop($r, 'description')])
    )
  }

  static async filtered($request: any): Promise<any> {
    let $q: any, $branch: any, $s: any, $like: any
    $q = PaidLinksList.paid(
      R.int(R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid()))
    )
    if (R.t(($branch = await Demo.currentBranchId()))) {
      R.call($q, 'where', ['i.branch_id', $branch])
    }
    if (R.t(($s = Search.term($request)))) {
      $like = Search.like()
      R.call($q, 'where', [
        ($w: any): any =>
          R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    R.call($w, 'where', ['p.number', $like, '' + '%' + R.s($s) + '%']),
                    'orWhere',
                    ['c.name', $like, '' + '%' + R.s($s) + '%']
                  ),
                  'orWhere',
                  ['i.number', $like, '' + '%' + R.s($s) + '%']
                ),
                'orWhere',
                ['l.provider_transaction_id', $like, '' + '%' + R.s($s) + '%']
              ),
              'orWhere',
              ['l.reference', $like, '' + '%' + R.s($s) + '%']
            ),
            'orWhere',
            ['u.name', $like, '' + '%' + R.s($s) + '%']
          ),
      ])
    }
    R.call(await ListFilters.orderPeriod($request), 'bound', [$q, 'l.paid_at'])
    return $q
  }

  static async handoverOf($ctx: any): Promise<any> {
    let $prep: any, $distinct: any
    if (($prep = R.at(R.at($ctx, 'prep'), 'handover') ?? null) != null) {
      return $prep
    }
    $distinct = R.call(
      R.call(F.collect(R.at($ctx, 'schedules') ?? R.l()), 'unique', ['label']),
      'values',
      []
    )
    return R.cmp(await R.call($distinct, 'count', []), 1) > 0
      ? R.m(
          ['kind', null],
          ['type', null],
          ['when', null],
          ['label', F.__('مواعيد متعددة')],
          [
            'details',
            R.call(
              R.call($distinct, 'map', [
                ($h: any): any => R.s(R.at($h, 'order')) + ': ' + R.s(R.at($h, 'label')),
              ]),
              'all',
              []
            ),
          ]
        )
      : (await R.call($distinct, 'count', [])) === 1
        ? R.call(
            R.call(F.collect(await R.call($distinct, 'first', [])), 'except', ['order']),
            'all',
            []
          )
        : null
  }

  static paid($bid: any): any {
    $bid = R.int($bid)
    return R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(
                      R.call(DB.table('customer_payment_links as l'), 'join', [
                        'customer_payments as p',
                        ($j: any): any =>
                          R.call(R.call($j, 'on', ['p.id', '=', 'l.customer_payment_id']), 'on', [
                            'p.business_id',
                            '=',
                            'l.business_id',
                          ]),
                      ]),
                      'join',
                      [
                        'customers as c',
                        ($j: any): any =>
                          R.call(R.call($j, 'on', ['c.id', '=', 'l.customer_id']), 'on', [
                            'c.business_id',
                            '=',
                            'l.business_id',
                          ]),
                      ]
                    ),
                    'leftJoin',
                    [
                      'customer_invoices as i',
                      ($j: any): any =>
                        R.call(R.call($j, 'on', ['i.id', '=', 'l.customer_invoice_id']), 'on', [
                          'i.business_id',
                          '=',
                          'l.business_id',
                        ]),
                    ]
                  ),
                  'leftJoin',
                  [
                    'users as u',
                    ($j: any): any =>
                      R.call(R.call($j, 'on', ['u.id', '=', 'l.created_by']), 'on', [
                        'u.business_id',
                        '=',
                        'l.business_id',
                      ]),
                  ]
                ),
                'where',
                ['l.business_id', $bid]
              ),
              'where',
              ['l.status', CustomerPaymentLink.PAID]
            ),
            'where',
            ['l.is_live', true]
          ),
          'whereNotNull',
          ['l.provider_transaction_id']
        ),
        'whereNotNull',
        ['l.paid_at']
      ),
      'whereNull',
      ['p.cancelled_at']
    )
  }

  static async query($request: any): Promise<any> {
    let $q: any
    $q = PaidLinksList.columns(await PaidLinksList.filtered($request))
    await Sort.apply($q, $request, PaidLinksList.SORTS, ($w: any): any =>
      R.call($w, 'orderByDesc', ['l.paid_at'])
    )
    R.call($q, 'orderByDesc', ['l.id'])
    return $q
  }

  static async row($r: any, $context: any = R.l()): Promise<any> {
    let _t1: any,
      $meta: any,
      $invoice: any,
      $ctx: any,
      $creator: any,
      _t2: any,
      $branch: any,
      $branches: any
    $meta = F.is_string(R.prop($r, 'meta'))
      ? R.t((_t1 = F.json_decode(R.prop($r, 'meta'), true)))
        ? _t1
        : R.l()
      : R.arr(R.prop($r, 'meta') ?? R.l())
    $invoice = R.t(R.prop($r, 'customer_invoice_id'))
      ? R.int(R.prop($r, 'customer_invoice_id'))
      : null
    $ctx = R.t($invoice) ? (R.at($context, $invoice) ?? R.l()) : R.l()
    $creator =
      R.prop($r, 'creator_name') != null && F.trim(R.s(R.prop($r, 'creator_name'))) !== ''
        ? R.s(R.prop($r, 'creator_name'))
        : null
    ;((_t2 = PaidLinksList.branchOf(R.prop($r, 'branch_name') ?? null, $ctx)),
      ($branch = R.at(_t2, 0)),
      ($branches = R.at(_t2, 1)),
      _t2)
    return R.m(
      ['key', 'link:' + R.s(R.prop($r, 'id'))],
      ['link_id', R.int(R.prop($r, 'id'))],
      ['id', R.prop($r, 'payment_number')],
      ['reference', R.prop($r, 'provider_transaction_id')],
      ['customer', Demo.customerLabel(R.prop($r, 'customer_name'))],
      ['type', R.t($invoice) ? PaidLinksList.INVOICE : PaidLinksList.STANDALONE],
      [
        'invoice',
        R.t($invoice) ? R.m(['id', $invoice], ['number', R.prop($r, 'invoice_number')]) : null,
      ],
      ['orders', R.at($ctx, 'orders') ?? R.l()],
      ['creator', $creator],
      ['branch', $branch],
      ['branches', $branches],
      [
        'products',
        R.at($ctx, 'products') != null
          ? SaleCells.products(
              R.at(R.at($ctx, 'products'), 'lines'),
              R.at(R.at($ctx, 'products'), 'pieces'),
              R.at(R.at($ctx, 'products'), 'addons')
            )
          : null,
      ],
      ['handover', await PaidLinksList.handoverOf($ctx)],
      ['amount', F.round(R.num(R.prop($r, 'amount')), 3)],
      ['date', R.call(Carbon.parse(R.prop($r, 'paid_at')), 'format', ['Y-m-d H:i'])],
      ['status', 'مدفوع'],
      [
        'review',
        !R.same(R.arr(R.at($meta, 'extra_transactions') ?? R.l()), R.l()) ||
          R.t(PaymobRefunds.flagged($meta)),
      ],
      [
        'payment',
        R.m(['id', R.int(R.prop($r, 'payment_id'))], ['number', R.prop($r, 'payment_number')]),
      ]
    )
  }

  static async rows($request: any): Promise<any> {
    let $rows: any, $context: any
    $rows = await R.call(await PaidLinksList.query($request), 'get', [])
    $context = await PaidLinksList.context($rows)
    return R.call(
      await R.call($rows, 'map', [async ($r: any) => await PaidLinksList.row($r, $context)]),
      'all',
      []
    )
  }

  static async totals($request: any): Promise<any> {
    let $sum: any, $all: any
    $sum = async ($narrow: any) => {
      let $q: any, $r: any
      $q = await PaidLinksList.filtered($request)
      await R.fn($narrow)($q)
      $r = await R.call(
        R.call($q, 'selectRaw', ['COUNT(*) AS n, COALESCE(SUM(l.amount), 0) AS amount']),
        'first',
        []
      )
      return R.m(
        ['count', R.int(R.prop($r, 'n') ?? 0)],
        ['amount', F.round(R.num(R.prop($r, 'amount') ?? 0), 3)]
      )
    }
    $all = await $sum((): any => null)
    return R.add(
      $all,
      R.m(
        [
          'on_invoices',
          await $sum(($q: any): any => R.call($q, 'whereNotNull', ['l.customer_invoice_id'])),
        ],
        [
          'standalone',
          await $sum(($q: any): any => R.call($q, 'whereNull', ['l.customer_invoice_id'])),
        ]
      )
    )
  }
}
R.register(PaidLinksList)
