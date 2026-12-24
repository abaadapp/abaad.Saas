// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { ReportingPeriod } from './ReportingPeriod.js'
import { CustomerInvoice } from '../../../../website/front/generated/classes/CustomerInvoice.js'
import { OrderStatus } from '../../../../website/front/generated/classes/OrderStatus.js'
import { SalesChannel } from './SalesChannel.js'
import { OrderPaymentState } from '../../../../website/front/generated/classes/OrderPaymentState.js'
import { R, F, DB } from '../../runtime.js'
import { SalesRegister as Base } from '../../../../website/front/generated/classes/SalesRegister.js'
import { extend } from '../../../render/extend.js'

export const SalesRegister: any = extend(
  Base,
  class extends (Base as any) {
    static get ORDER(): any {
      return R.once(this, 'ORDER', () => 'order')
    }
    static get INVOICE(): any {
      return R.once(this, 'INVOICE', () => 'invoice')
    }
    static get SOURCE_INVOICE(): any {
      return R.once(this, 'SOURCE_INVOICE', () => 'invoice')
    }
    static get AWAITING_PAYMENT(): any {
      return R.once(this, 'AWAITING_PAYMENT', () => 'بانتظار السداد')
    }

    static async forCustomer($businessId: any, $customerId: any): Promise<any> {
      let $all: any
      $businessId = R.int($businessId)
      $customerId = R.int($customerId)
      $all = ReportingPeriod.all()
      return R.call(DB.query(), 'fromSub', [
        R.call(await SalesRegister.orders($businessId, null, $all, null, $customerId), 'unionAll', [
          await SalesRegister.invoices($businessId, null, $all, $customerId),
        ]),
        'r',
      ])
    }

    static async invoices(
      $bid: any,
      $branch: any,
      $period: any,
      $customer: any = null
    ): Promise<any> {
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
        await R.call(
          await R.call(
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
                    R.call(R.call($w, 'selectRaw', ['1']), 'from', [
                      'customer_invoice_orders as l',
                    ]),
                    'whereColumn',
                    ['l.customer_invoice_id', 'customer_invoices.id']
                  ),
              ]
            ),
            'when',
            [
              $branch,
              ($w: any): any => R.call($w, 'where', ['customer_invoices.branch_id', $branch]),
            ]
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

    static async orders(
      $bid: any,
      $branch: any,
      $period: any,
      $source: any,
      $customer: any = null
    ): Promise<any> {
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
        await R.call(
          await R.call(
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

    static sorted($q: any): any {
      return R.call(
        R.call(R.call($q, 'orderByDesc', ['r.sold_at']), 'orderBy', ['r.kind']),
        'orderByDesc',
        ['r.id']
      )
    }
  }
)
