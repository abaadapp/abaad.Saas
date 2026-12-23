// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SalesRegister } from './SalesRegister.js'
import { Cheques } from './Cheques.js'
import { Transaction } from './Transaction.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { OrderStatus } from './OrderStatus.js'
import { R, F, DB } from '../../runtime/index.js'

export class OrderPaymentState {
  static fqcn = 'App\\Support\\OrderPaymentState'
  static get PAID(): any {
    return R.once(this, 'PAID', () => SalesRegister.PAID)
  }
  static get REFUNDED(): any {
    return R.once(this, 'REFUNDED', () => 'مسترد بالكامل')
  }
  static get PARTLY_REFUNDED(): any {
    return R.once(this, 'PARTLY_REFUNDED', () => 'مسترد جزئيًا')
  }
  static get CHEQUE_PENDING(): any {
    return R.once(this, 'CHEQUE_PENDING', () => 'شيك تحت التحصيل')
  }
  static get VOID(): any {
    return R.once(this, 'VOID', () => SalesRegister.VOID)
  }
  static get PARTIAL(): any {
    return R.once(this, 'PARTIAL', () => SalesRegister.PARTIAL)
  }
  static get UNPAID(): any {
    return R.once(this, 'UNPAID', () => SalesRegister.UNPAID)
  }

  static blank(): any {
    return R.m(['state', OrderPaymentState.PAID], ['label', OrderPaymentState.PAID])
  }

  static async chequesPending($invoiceIds: any): Promise<any> {
    if (R.same($invoiceIds, R.l())) {
      return R.l()
    }
    return R.call(
      R.call(
        await R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(DB.table('customer_payment_allocations as a'), 'join', [
                      'customer_payments as p',
                      'p.id',
                      '=',
                      'a.customer_payment_id',
                    ]),
                    'whereIn',
                    ['a.customer_invoice_id', $invoiceIds]
                  ),
                  'whereNull',
                  ['p.cancelled_at']
                ),
                'where',
                ['p.cheque_status', Cheques.PENDING]
              ),
              'groupBy',
              ['a.customer_invoice_id']
            ),
            'selectRaw',
            ['a.customer_invoice_id as id, COALESCE(SUM(a.amount), 0) as s']
          ),
          'pluck',
          ['s', 'id']
        ),
        'map',
        [($v: any): any => R.num($v)]
      ),
      'all',
      []
    )
  }

  static async forInvoices($states: any): Promise<any> {
    let $cheques: any, $out: any, $id: any, $state: any, $label: any
    $cheques = await OrderPaymentState.chequesPending(F.array_map('intval', F.array_keys($states)))
    $out = R.l()
    L1: for (const [k1, v1] of R.each($states)) {
      $id = k1
      $state = v1
      $label =
        R.same($state, OrderPaymentState.PAID) && R.cmp(R.at($cheques, R.int($id)) ?? 0, 0.0005) > 0
          ? OrderPaymentState.CHEQUE_PENDING
          : $state
      $out = R.put($out, [R.int($id)], R.m(['state', $state], ['label', $label]))
    }
    return $out
  }

  static async forOrders($businessId: any, $orderIds: any): Promise<any> {
    let $rows: any, $refunds: any, $cheques: any, $out: any, $r: any, $state: any, $label: any
    $businessId = R.int($businessId)
    $orderIds = F.array_values(F.array_unique(F.array_map('intval', $orderIds)))
    if (R.same($orderIds, R.l())) {
      return R.l()
    }
    $rows = await R.call(
      R.call(
        R.call(
          R.call(OrderPaymentState.joinCover(DB.table('orders as o')), 'where', [
            'o.business_id',
            $businessId,
          ]),
          'whereIn',
          ['o.id', $orderIds]
        ),
        'selectRaw',
        [
          F.implode(
            ', ',
            R.l(
              'o.id',
              'o.total',
              'customer_invoices.id as cover_id',
              R.s(OrderPaymentState.stateSql()) + ' as pay_state'
            )
          ),
        ]
      ),
      'get',
      []
    )
    $refunds = await R.call(
      R.call(
        R.call(
          R.call(
            R.call(Transaction.query().where('business_id', $businessId), 'whereIn', [
              'order_id',
              $orderIds,
            ]),
            'where',
            ['kind', Transaction.ORDER_REFUND]
          ),
          'groupBy',
          ['order_id']
        ),
        'selectRaw',
        ['order_id, COALESCE(SUM(amount), 0) as s']
      ),
      'pluck',
      ['s', 'order_id']
    )
    $cheques = await OrderPaymentState.chequesPending(
      R.call(
        R.call(
          R.call(
            R.call(R.call(await R.call($rows, 'pluck', ['cover_id']), 'filter', []), 'map', [
              ($id: any): any => R.int($id),
            ]),
            'unique',
            []
          ),
          'values',
          []
        ),
        'all',
        []
      )
    )
    $out = R.l()
    L2: for (const [, v2] of R.each($rows)) {
      $r = v2
      $state = R.s(R.prop($r, 'pay_state'))
      $label = $state
      if (R.same($state, OrderPaymentState.PAID)) {
        if (R.num(R.at($refunds, R.prop($r, 'id')) ?? 0) > 0.0005) {
          $label =
            R.num(R.prop($r, 'total')) <= 0.0005
              ? OrderPaymentState.REFUNDED
              : OrderPaymentState.PARTLY_REFUNDED
        } else if (
          R.t(R.prop($r, 'cover_id')) &&
          R.cmp(R.at($cheques, R.int(R.prop($r, 'cover_id'))) ?? 0, 0.0005) > 0
        ) {
          $label = OrderPaymentState.CHEQUE_PENDING
        }
      }
      $out = R.put($out, [R.int(R.prop($r, 'id'))], R.m(['state', $state], ['label', $label]))
    }
    return $out
  }

  static joinCover($q: any, $o: any = 'o'): any {
    $o = R.s($o)
    return R.call($q, 'leftJoin', [
      'customer_invoices',
      ($j: any): any =>
        R.call($j, 'on', [
          'customer_invoices.id',
          '=',
          DB.raw(
            '(SELECT MIN(l.customer_invoice_id) FROM customer_invoice_orders l' +
              ' JOIN customer_invoices x ON x.id = l.customer_invoice_id' +
              ('' + ' WHERE l.order_id = ' + R.s($o) + ".id AND x.status <> '") +
              R.s(CustomerInvoice.CANCELLED) +
              "')"
          ),
        ]),
    ])
  }

  static async of($order: any): Promise<any> {
    return (
      R.at(
        await OrderPaymentState.forOrders(
          R.int(R.prop($order, 'business_id')),
          R.l(R.int(R.prop($order, 'id')))
        ),
        R.int(R.prop($order, 'id'))
      ) ?? OrderPaymentState.blank()
    )
  }

  static parts($o: any): any {
    $o = R.s($o)
    return R.l(
      "customer_invoices.status = '" + R.s(CustomerInvoice.ISSUED) + "'",
      '' + R.s($o) + ".payment_status = 'غير مدفوع'",
      "'" + R.s(OrderStatus.CANCELLED) + "'"
    )
  }

  static stateSql($o: any = 'o'): any {
    let _t1: any, $live: any, $unpaid: any, $cancelled: any, $out: any, $paidInv: any
    $o = R.s($o)
    ;((_t1 = OrderPaymentState.parts($o)),
      ($live = R.at(_t1, 0)),
      ($unpaid = R.at(_t1, 1)),
      ($cancelled = R.at(_t1, 2)),
      _t1)
    $out = CustomerInvoice.outstandingSql()
    $paidInv = CustomerInvoice.paidSql()
    return (
      '' +
      'CASE WHEN ' +
      R.s($o) +
      '.status = ' +
      R.s($cancelled) +
      " THEN '" +
      R.s(OrderPaymentState.VOID) +
      "'" +
      ('' + ' WHEN ' + R.s($live) + ' THEN (CASE WHEN ' + R.s($out) + " <= 0.0005 THEN '") +
      R.s(OrderPaymentState.PAID) +
      "'" +
      ('' + ' WHEN ' + R.s($paidInv) + " > 0 THEN '") +
      R.s(OrderPaymentState.PARTIAL) +
      "' ELSE '" +
      R.s(OrderPaymentState.UNPAID) +
      "' END)" +
      ('' + ' WHEN ' + R.s($unpaid) + " THEN '") +
      R.s(OrderPaymentState.UNPAID) +
      "'" +
      ('' + ' WHEN COALESCE(' + R.s($o) + ".balance_due, 0) > 0.0005 THEN '") +
      R.s(OrderPaymentState.PARTIAL) +
      "'" +
      " ELSE '" +
      R.s(OrderPaymentState.PAID) +
      "' END"
    )
  }
}
R.register(OrderPaymentState)
