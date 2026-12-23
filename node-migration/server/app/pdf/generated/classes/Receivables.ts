// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Cheques } from './Cheques.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Order } from './Order.js'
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
