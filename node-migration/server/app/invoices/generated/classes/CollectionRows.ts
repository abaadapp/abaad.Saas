// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Cheques } from './Cheques.js'
import { CustomerPayments } from './CustomerPayments.js'
import { JournalEntry } from './JournalEntry.js'
import { Transaction } from './Transaction.js'
import { PaymentMethods } from './PaymentMethods.js'
import { Customer } from './Customer.js'
import { R, F, DB, Carbon } from '../../render/runtime.js'
import { Contention } from '../../render/contention.js'

export class CollectionRows {
  static fqcn = 'App\\Support\\CollectionRows'

  static eligible($payment: any): any {
    if (R.prop($payment, 'cancelled_at') != null) {
      return false
    }
    if (R.t(Cheques.isCheque(R.s(R.prop($payment, 'method'))))) {
      return R.same(R.prop($payment, 'cheque_status'), Cheques.CLEARED)
    }
    return true
  }

  static async entryOf($payment: any): Promise<any> {
    let $source: any
    $source = R.t(Cheques.isCheque(R.s(R.prop($payment, 'method'))))
      ? Cheques.SOURCE_CLEAR
      : CustomerPayments.SOURCE
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(
              JournalEntry.query().where('business_id', R.prop($payment, 'business_id')),
              'where',
              ['sourceable_type', 'App\\Models\\CustomerPayment']
            ),
            'where',
            ['sourceable_id', R.prop($payment, 'id')]
          ),
          'where',
          ['source', $source]
        ),
        'latest',
        ['id']
      ),
      'first',
      []
    )
  }

  static async incomeOf($payment: any): Promise<any> {
    let $sum: any
    $sum = await R.call(
      R.call(
        R.call(
          R.call(
            R.call(DB.table('customer_payment_allocations as a'), 'join', [
              'customer_invoices as i',
              'i.id',
              '=',
              'a.customer_invoice_id',
            ]),
            'where',
            ['a.customer_payment_id', R.prop($payment, 'id')]
          ),
          'where',
          ['i.business_id', R.prop($payment, 'business_id')]
        ),
        'whereNotExists',
        [
          ($q: any): any =>
            R.call(
              R.call(R.call($q, 'selectRaw', ['1']), 'from', ['customer_invoice_orders as o']),
              'whereColumn',
              ['o.customer_invoice_id', 'i.id']
            ),
        ]
      ),
      'sum',
      ['a.amount']
    )
    return F.round(F.max(0, F.min(R.num($sum), R.num(R.prop($payment, 'amount')))), 3)
  }

  static async insert(
    $payment: any,
    $amount: any,
    $description: any,
    $method: any,
    $when: any,
    $entry: any
  ): Promise<any> {
    $amount = R.num($amount)
    $description = R.s($description)
    $method = R.s($method)
    return await Transaction.query().create(
      R.m(
        ['business_id', R.prop($payment, 'business_id')],
        ['customer_payment_id', R.prop($payment, 'id')],
        ['reference', R.prop($payment, 'number')],
        ['description', F.mb_substr($description, 0, 255)],
        ['kind', Transaction.CUSTOMER_COLLECTION],
        ['type', 'دخل'],
        ['method', $method === 'تحويل' ? PaymentMethods.TRANSFER : $method],
        ['bank_account_id', R.prop($payment, 'bank_account_id')],
        ['amount', $amount],
        ['tax_amount', 0],
        ['employee_name', R.prop(R.call(F.auth(), 'user', []), 'name')],
        ['occurred_at', $when],
        ['journal_entry_id', R.prop($entry, 'id')]
      )
    )
  }

  static async record($payment: any, $entry: any = null, $at: any = null): Promise<any> {
    let $existing: any,
      $amount: any,
      $cheque: any,
      $when: any,
      $numbers: any,
      $customer: any,
      $description: any,
      $method: any
    if (!R.t(CollectionRows.eligible($payment))) {
      return null
    }
    $existing = await R.call(
      R.call(Transaction.query().withTrashed(), 'where', [
        'customer_payment_id',
        R.prop($payment, 'id'),
      ]),
      'first',
      []
    )
    if (R.t($existing)) {
      if (
        R.t(R.call($existing, 'trashed', [])) &&
        R.t(Cheques.isCheque(R.s(R.prop($payment, 'method'))))
      ) {
        await R.call($existing, 'restore', [])
        await R.call($existing, 'update', [
          R.m(
            ['occurred_at', $at ?? R.prop($payment, 'cheque_settled_at') ?? F.now()],
            ['bank_account_id', R.prop($payment, 'bank_account_id')],
            ['journal_entry_id', R.prop($entry ?? (await CollectionRows.entryOf($payment)), 'id')]
          ),
        ])
      }
      return $existing
    }
    $amount = await CollectionRows.incomeOf($payment)
    if (R.cmp($amount, 0) <= 0) {
      return null
    }
    $entry ??= await CollectionRows.entryOf($payment)
    $cheque = Cheques.isCheque(R.s(R.prop($payment, 'method')))
    $when =
      $at ??
      (R.t($cheque) && R.t(R.prop($payment, 'cheque_settled_at'))
        ? Carbon.parse(R.prop($payment, 'cheque_settled_at'))
        : Carbon.parse(R.prop($payment, 'occurred_at')))
    if (R.t(R.call($when, 'isToday', [])) && R.call($when, 'format', ['H:i:s']) === '00:00:00') {
      $when = F.now()
    }
    $numbers = R.call(
      R.call(
        R.call(
          R.call(
            await R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(DB.table('customer_payment_allocations as a'), 'join', [
                      'customer_invoices as i',
                      'i.id',
                      '=',
                      'a.customer_invoice_id',
                    ]),
                    'where',
                    ['a.customer_payment_id', R.prop($payment, 'id')]
                  ),
                  'whereNotExists',
                  [
                    ($q: any): any =>
                      R.call(
                        R.call(R.call($q, 'selectRaw', ['1']), 'from', [
                          'customer_invoice_orders as o',
                        ]),
                        'whereColumn',
                        ['o.customer_invoice_id', 'i.id']
                      ),
                  ]
                ),
                'orderBy',
                ['i.id']
              ),
              'pluck',
              ['i.number']
            ),
            'filter',
            []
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
    $customer = await R.call(
      R.call(Customer.query().where('business_id', R.prop($payment, 'business_id')), 'whereKey', [
        R.prop($payment, 'customer_id'),
      ]),
      'value',
      ['name']
    )
    $description =
      R.s(F.__('تحصيل فاتورة')) +
      ' ' +
      F.implode('، ', $numbers) +
      R.s(R.t($customer) ? ' — ' + R.s($customer) : '') +
      R.s(
        R.t(R.prop($payment, 'external_reference'))
          ? ' — ' + R.s(F.__('مرجع')) + ' ' + R.s(R.prop($payment, 'external_reference'))
          : ''
      )
    $method = R.s(R.prop($payment, 'method'))
    return await Contention.attemptOr(
      (
        ($when: any): any =>
        async () =>
          await CollectionRows.insert($payment, $amount, $description, $method, $when, $entry)
      )($when),
      async ($e: any) =>
        (await R.call(
          R.call(Transaction.query().withTrashed(), 'where', [
            'customer_payment_id',
            R.prop($payment, 'id'),
          ]),
          'first',
          []
        )) ?? R.raise($e)
    )
  }
}
R.register(CollectionRows)
