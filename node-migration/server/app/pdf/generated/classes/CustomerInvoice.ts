// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Cheques } from './Cheques.js'
import { R, F, DB } from '../../runtime/index.js'

export class CustomerInvoice extends R.Model {
  static fqcn = 'App\\Models\\CustomerInvoice'
  static meta = {
    table: 'customer_invoices',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      document_snapshot: 'array',
      issued_at: 'date',
      due_at: 'date',
      issued_by_at: 'datetime',
      cancelled_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CustomerInvoice',
    foreign: 'customer_invoice_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }
  static get DRAFT(): any {
    return R.once(this, 'DRAFT', () => 'مسودة')
  }
  static get ISSUED(): any {
    return R.once(this, 'ISSUED', () => 'صادرة')
  }
  static get CANCELLED(): any {
    return R.once(this, 'CANCELLED', () => 'ملغاة')
  }

  allocations(): any {
    return R.call(this, 'hasMany', ['App\\Models\\CustomerPaymentAllocation'])
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  creditNotes(): any {
    return R.call(this, 'hasMany', ['App\\Models\\CustomerCreditNote'])
  }

  static creditedSql(): any {
    return (
      '(SELECT COALESCE(SUM(n.amount), 0) FROM customer_credit_notes n' +
      ' WHERE n.customer_invoice_id = customer_invoices.id)'
    )
  }

  async creditedTotal(): Promise<any> {
    return F.round(R.num(await R.call(R.call(this, 'creditNotes', []), 'sum', ['amount'])), 3)
  }

  customer(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Customer'])
  }

  debitNotes(): any {
    return R.call(this, 'hasMany', ['App\\Models\\CustomerDebitNote'])
  }

  static debitedSql(): any {
    return (
      '(SELECT COALESCE(SUM(d.amount), 0) FROM customer_debit_notes d' +
      ' WHERE d.customer_invoice_id = customer_invoices.id)'
    )
  }

  async debitedTotal(): Promise<any> {
    return F.round(R.num(await R.call(R.call(this, 'debitNotes', []), 'sum', ['amount'])), 3)
  }

  async effectiveTotal(): Promise<any> {
    return F.round(
      R.num(R.add(R.num(R.prop(this, 'total')), await R.call(this, 'debitedTotal', []))) -
        R.num(await R.call(this, 'creditedTotal', [])),
      3
    )
  }

  items(): any {
    return R.call(
      R.call(R.call(this, 'hasMany', ['App\\Models\\CustomerInvoiceItem']), 'orderBy', [
        'sort_order',
      ]),
      'orderBy',
      ['id']
    )
  }

  async outstanding(): Promise<any> {
    if (!R.same(R.prop(this, 'status'), CustomerInvoice.ISSUED)) {
      return 0
    }
    return F.round(
      F.max(
        0,
        R.num(await R.call(this, 'effectiveTotal', [])) - R.num(await R.call(this, 'paidTotal', []))
      ),
      3
    )
  }

  static outstandingSql(): any {
    return (
      '(customer_invoices.total + ' +
      R.s(CustomerInvoice.debitedSql()) +
      ' - ' +
      R.s(CustomerInvoice.paidSql()) +
      ' - ' +
      R.s(CustomerInvoice.creditedSql()) +
      ')'
    )
  }

  static paidSql(): any {
    return (
      '(SELECT COALESCE(SUM(a.amount), 0) FROM customer_payment_allocations a' +
      ' JOIN customer_payments p ON p.id = a.customer_payment_id' +
      ' WHERE a.customer_invoice_id = customer_invoices.id AND p.cancelled_at IS NULL' +
      " AND (p.cheque_status IS NULL OR p.cheque_status <> 'مرتجع'))"
    )
  }

  async paidTotal(): Promise<any> {
    return F.round(
      R.num(
        await R.call(
          R.call(
            R.call(
              R.call(
                R.call(DB.table('customer_payment_allocations as a'), 'join', [
                  'customer_payments as p',
                  'p.id',
                  '=',
                  'a.customer_payment_id',
                ]),
                'where',
                ['a.customer_invoice_id', R.prop(this, 'id')]
              ),
              'whereNull',
              ['p.cancelled_at']
            ),
            'where',
            [
              ($q: any): any =>
                R.call(R.call($q, 'whereNull', ['p.cheque_status']), 'orWhere', [
                  'p.cheque_status',
                  '<>',
                  Cheques.BOUNCED,
                ]),
            ]
          ),
          'sum',
          ['a.amount']
        )
      ),
      3
    )
  }

  project(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Project'])
  }

  scopeLive($query: any): any {
    return R.call($query, 'where', ['status', CustomerInvoice.ISSUED])
  }
}
R.register(CustomerInvoice)
