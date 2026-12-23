// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Cheques } from './Cheques.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Order } from './Order.js'
import { CustomerPayment } from './CustomerPayment.js'
import { R, F, DB } from '../../runtime/index.js'

export class Receivables {
  static fqcn = 'App\\Support\\Receivables'

  static async credit($businessId: any, $customerId: any = null): Promise<any> {
    let $live: any, $paid: any, $allocated: any, $owed: any, $overCredited: any
    $businessId = R.int($businessId)
    if ($customerId != null) $customerId = R.int($customerId)
    $live = ($q: any): any =>
      R.call(
        R.call(
          R.call(R.call($q, 'where', ['p.business_id', $businessId]), 'whereNull', [
            'p.cancelled_at',
          ]),
          'where',
          [
            ($w: any): any =>
              R.call(R.call($w, 'whereNull', ['p.cheque_status']), 'orWhere', [
                'p.cheque_status',
                '<>',
                Cheques.BOUNCED,
              ]),
          ]
        ),
        'when',
        [$customerId != null, ($w: any): any => R.call($w, 'where', ['p.customer_id', $customerId])]
      )
    $paid = R.num(await R.call($live(DB.table('customer_payments as p')), 'sum', ['p.amount']))
    $allocated = R.num(
      await R.call(
        $live(
          R.call(DB.table('customer_payment_allocations as a'), 'join', [
            'customer_payments as p',
            'p.id',
            '=',
            'a.customer_payment_id',
          ])
        ),
        'sum',
        ['a.amount']
      )
    )
    $owed = CustomerInvoice.outstandingSql()
    $overCredited = R.num(
      await R.call(
        R.call(
          R.call(
            R.call(CustomerInvoice.query().where('business_id', $businessId), 'live', []),
            'when',
            [
              $customerId != null,
              ($q: any): any => R.call($q, 'where', ['customer_id', $customerId]),
            ]
          ),
          'whereRaw',
          ['' + R.s($owed) + ' < -0.0005']
        ),
        'sum',
        [DB.raw('' + '0 - ' + R.s($owed))]
      )
    )
    return F.round(R.add(R.num($paid) - R.num($allocated), $overCredited), 3)
  }

  static async customerCredit($businessId: any, $customerId: any): Promise<any> {
    $businessId = R.int($businessId)
    $customerId = R.int($customerId)
    return await Receivables.credit($businessId, $customerId)
  }

  static async customerOutstanding($businessId: any, $customerId: any): Promise<any> {
    $businessId = R.int($businessId)
    $customerId = R.int($customerId)
    return F.round(
      R.add(
        await R.call(await Receivables.openInvoices($businessId, $customerId), 'sum', [
          async ($i: any) => await R.call($i, 'outstanding', []),
        ]),
        await Receivables.uninvoicedTotal($businessId, $customerId)
      ),
      3
    )
  }

  static async openInvoices($businessId: any, $customerId: any = null): Promise<any> {
    let $q: any
    $businessId = R.int($businessId)
    if ($customerId != null) $customerId = R.int($customerId)
    $q = R.call(
      R.call(
        R.call(
          R.call(CustomerInvoice.query().where('business_id', $businessId), 'live', []),
          'with',
          ['customer']
        ),
        'orderBy',
        ['due_at']
      ),
      'orderBy',
      ['id']
    )
    if ($customerId != null) {
      R.call($q, 'where', ['customer_id', $customerId])
    }
    return R.call(
      await R.call(await R.call($q, 'get', []), 'filter', [
        async ($i: any) => R.cmp(await R.call($i, 'outstanding', []), 0) > 0,
      ]),
      'values',
      []
    )
  }

  static orderBalanceQuery($businessId: any, $customerId: any, $branchId: any): any {
    $businessId = R.int($businessId)
    if ($customerId != null) $customerId = R.int($customerId)
    if ($branchId != null) $branchId = R.int($branchId)
    return R.call(
      R.call(
        R.call(
          R.call(
            R.call(Order.query().where('business_id', $businessId), 'where', [
              'payment_status',
              '!=',
              'غير مدفوع',
            ]),
            'where',
            ['status', '!=', Order.CANCELLED]
          ),
          'where',
          ['balance_due', '>', 0]
        ),
        'when',
        [$customerId != null, ($q: any): any => R.call($q, 'where', ['customer_id', $customerId])]
      ),
      'when',
      [$branchId != null, ($q: any): any => R.call($q, 'where', ['branch_id', $branchId])]
    )
  }

  static async orderBalances(
    $businessId: any,
    $customerId: any = null,
    $branchId: any = null
  ): Promise<any> {
    $businessId = R.int($businessId)
    if ($customerId != null) $customerId = R.int($customerId)
    if ($branchId != null) $branchId = R.int($branchId)
    return F.round(
      R.num(
        await R.call(Receivables.orderBalanceQuery($businessId, $customerId, $branchId), 'sum', [
          'balance_due',
        ])
      ),
      3
    )
  }

  static async statement($businessId: any, $customerId: any, $from: any, $to: any): Promise<any> {
    let $rows: any,
      $invoices: any,
      $inv: any,
      $note: any,
      $payments: any,
      $p: any,
      $opening: any,
      $out: any,
      $running: any,
      $r: any,
      $delta: any
    $businessId = R.int($businessId)
    $customerId = R.int($customerId)
    $rows = R.l()
    $invoices = await R.call(
      R.call(
        R.call(CustomerInvoice.query().where('business_id', $businessId), 'where', [
          'customer_id',
          $customerId,
        ]),
        'where',
        ['status', CustomerInvoice.ISSUED]
      ),
      'get',
      []
    )
    L1: for (const [, v1] of R.each($invoices)) {
      $inv = v1
      $rows = R.put(
        $rows,
        [R.NEXT],
        R.m(
          ['at', R.prop($inv, 'issued_at')],
          ['kind', 'فاتورة'],
          ['ref', R.prop($inv, 'number')],
          ['debit', F.round(R.num(R.prop($inv, 'total')), 3)],
          ['credit', 0]
        )
      )
      L2: for (const [, v2] of R.each(await R.prop($inv, 'creditNotes'))) {
        $note = v2
        $rows = R.put(
          $rows,
          [R.NEXT],
          R.m(
            ['at', R.prop($note, 'issued_at')],
            ['kind', 'إشعار دائن'],
            ['ref', R.prop($note, 'number')],
            ['debit', 0],
            ['credit', F.round(R.num(R.prop($note, 'amount')), 3)]
          )
        )
      }
      L3: for (const [, v3] of R.each(await R.prop($inv, 'debitNotes'))) {
        $note = v3
        $rows = R.put(
          $rows,
          [R.NEXT],
          R.m(
            ['at', R.prop($note, 'issued_at')],
            ['kind', 'إشعار مدين'],
            ['ref', R.prop($note, 'number')],
            ['debit', F.round(R.num(R.prop($note, 'amount')), 3)],
            ['credit', 0]
          )
        )
      }
    }
    $payments = await R.call(
      R.call(
        R.call(CustomerPayment.query().where('business_id', $businessId), 'where', [
          'customer_id',
          $customerId,
        ]),
        'live',
        []
      ),
      'get',
      []
    )
    L4: for (const [, v4] of R.each($payments)) {
      $p = v4
      $rows = R.put(
        $rows,
        [R.NEXT],
        R.m(
          ['at', R.prop($p, 'occurred_at')],
          ['kind', 'تحصيل'],
          ['ref', R.prop($p, 'number')],
          ['debit', 0],
          ['credit', F.round(R.num(R.prop($p, 'amount')), 3)]
        )
      )
    }
    F.usort($rows, ($a: any, $b: any): any =>
      R.cmp(
        R.l(R.prop(R.at($a, 'at'), 'timestamp') ?? 0, R.at($a, 'ref')),
        R.l(R.prop(R.at($b, 'at'), 'timestamp') ?? 0, R.at($b, 'ref'))
      )
    )
    $opening = 0
    $out = R.l()
    $running = 0
    L5: for (const [, v5] of R.each($rows)) {
      $r = v5
      $delta = R.num(R.at($r, 'debit')) - R.num(R.at($r, 'credit'))
      if (R.at($r, 'at') != null && R.t(R.call(R.at($r, 'at'), 'lt', [$from]))) {
        $opening = F.round(R.add($opening, $delta), 3)
        continue L5
      }
      if (R.at($r, 'at') != null && R.t(R.call(R.at($r, 'at'), 'gt', [$to]))) {
        continue L5
      }
      $running = F.round(R.add(R.same($out, R.l()) ? $opening : $running, $delta), 3)
      $out = R.put(
        $out,
        [R.NEXT],
        R.cp(
          R.add(
            $r,
            R.m(['at', R.call(R.at($r, 'at'), 'format', ['Y-m-d'], true)], ['balance', $running])
          )
        )
      )
    }
    return R.m(
      ['opening', $opening],
      ['rows', R.cp($out)],
      ['closing', R.same($out, R.l()) ? $opening : $running]
    )
  }

  static async uninvoicedOrders(
    $businessId: any,
    $customerId: any = null,
    $branchId: any = null
  ): Promise<any> {
    $businessId = R.int($businessId)
    if ($customerId != null) $customerId = R.int($customerId)
    if ($branchId != null) $branchId = R.int($branchId)
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(Order.query().where('business_id', $businessId), 'where', [
                      'payment_status',
                      'غير مدفوع',
                    ]),
                    'whereNotNull',
                    ['customer_id']
                  ),
                  'where',
                  ['status', '!=', Order.CANCELLED]
                ),
                'when',
                [
                  $customerId != null,
                  ($q: any): any => R.call($q, 'where', ['customer_id', $customerId]),
                ]
              ),
              'when',
              [$branchId != null, ($q: any): any => R.call($q, 'where', ['branch_id', $branchId])]
            ),
            'whereDoesntHave',
            [
              'customerInvoices',
              ($q: any): any => R.call($q, 'where', ['status', '!=', CustomerInvoice.CANCELLED]),
            ]
          ),
          'orderBy',
          ['ordered_at']
        ),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
  }

  static async uninvoicedTotal(
    $businessId: any,
    $customerId: any = null,
    $branchId: any = null
  ): Promise<any> {
    $businessId = R.int($businessId)
    if ($customerId != null) $customerId = R.int($customerId)
    if ($branchId != null) $branchId = R.int($branchId)
    return F.round(
      R.add(
        await R.call(
          await Receivables.uninvoicedOrders($businessId, $customerId, $branchId),
          'sum',
          [($o: any): any => R.num(R.prop($o, 'total'))]
        ),
        await Receivables.orderBalances($businessId, $customerId, $branchId)
      ),
      3
    )
  }
}
R.register(Receivables)
