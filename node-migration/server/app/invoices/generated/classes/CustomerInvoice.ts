// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Cheques } from './Cheques.js'
import { R, F, DB } from '../../render/runtime.js'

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

  async amountLeft(): Promise<any> {
    if (!R.same(R.prop(this, 'status'), CustomerInvoice.ISSUED)) {
      return 0
    }
    return F.round(F.max(0, await R.call(this, 'effectiveTotal', [])), 3)
  }

  attachments(): any {
    return R.call(this, 'hasMany', ['App\\Models\\CustomerInvoiceAttachment'])
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  async coversOrders(): Promise<any> {
    return await R.call(R.call(this, 'orders', []), 'exists', [])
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
    return (
      R.at(R.prop(this, 'amounts'), 'credited') ??
      F.round(R.num(await R.call(R.call(this, 'creditNotes', []), 'sum', ['amount'])), 3)
    )
  }

  customer(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Customer'])
  }

  async daysOverdue(): Promise<any> {
    if (R.prop(this, 'due_at') == null || R.cmp(await R.call(this, 'outstanding', []), 0) <= 0) {
      return 0
    }
    return F.max(
      0,
      R.int(R.call(R.call(R.prop(this, 'due_at'), 'endOfDay', []), 'diffInDays', [F.now(), false]))
    )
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
    return (
      R.at(R.prop(this, 'amounts'), 'debited') ??
      F.round(R.num(await R.call(R.call(this, 'debitNotes', []), 'sum', ['amount'])), 3)
    )
  }

  deliveryNotes(): any {
    return R.call(R.call(this, 'hasMany', ['App\\Models\\DeliveryNote']), 'orderBy', ['id'])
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

  orders(): any {
    return R.call(this, 'belongsToMany', ['App\\Models\\Order', 'customer_invoice_orders'])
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
    if (R.prop(this, 'amounts') != null) {
      return R.at(R.prop(this, 'amounts'), 'paid')
    }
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

  async paymentState(): Promise<any> {
    let $out: any
    if (R.same(R.prop(this, 'status'), CustomerInvoice.CANCELLED)) {
      return 'ملغاة'
    }
    if (R.same(R.prop(this, 'status'), CustomerInvoice.DRAFT)) {
      return 'مسودة'
    }
    $out = await R.call(this, 'outstanding', [])
    if (R.cmp($out, 0) <= 0) {
      return 'مدفوعة'
    }
    if (
      R.prop(this, 'due_at') != null &&
      R.t(R.call(R.call(R.prop(this, 'due_at'), 'endOfDay', []), 'isPast', []))
    ) {
      return 'متأخرة'
    }
    return R.cmp(await R.call(this, 'paidTotal', []), 0) > 0 ? 'مدفوعة جزئيًا' : 'غير مدفوعة'
  }

  preparation(): any {
    return R.call(this, 'hasOne', ['App\\Models\\CustomerInvoicePreparation'])
  }

  project(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Project'])
  }

  refresh(): any {
    R.setProp(this, 'amounts', null)
    return super.refresh()
  }

  revisions(): any {
    return R.call(
      R.call(this, 'hasMany', ['App\\Models\\CustomerInvoiceRevision']),
      'orderByDesc',
      ['revision']
    )
  }

  scopeLive($query: any): any {
    return R.call($query, 'where', ['status', CustomerInvoice.ISSUED])
  }

  scopeOverdue($query: any): any {
    return R.call(
      R.call(
        R.call(R.call($query, 'where', ['status', CustomerInvoice.ISSUED]), 'whereNotNull', [
          'due_at',
        ]),
        'whereDate',
        ['due_at', '<', R.call(F.now(), 'toDateString', [])]
      ),
      'whereRaw',
      [R.s(CustomerInvoice.outstandingSql()) + ' > 0.0005']
    )
  }

  scopePaymentState($query: any, $state: any): any {
    let _t1: any
    $state = R.s($state)
    return (
      (_t1 = $state),
      _t1 === 'مسودة'
        ? R.call($query, 'where', ['status', CustomerInvoice.DRAFT])
        : _t1 === 'ملغاة'
          ? R.call($query, 'where', ['status', CustomerInvoice.CANCELLED])
          : _t1 === 'مدفوعة'
            ? R.call(R.call($query, 'where', ['status', CustomerInvoice.ISSUED]), 'whereRaw', [
                R.s(CustomerInvoice.outstandingSql()) + ' <= 0.0005',
              ])
            : _t1 === 'متأخرة'
              ? R.call($query, 'overdue', [])
              : _t1 === 'مدفوعة جزئيًا'
                ? R.call(
                    R.call(
                      R.call(
                        R.call($query, 'where', ['status', CustomerInvoice.ISSUED]),
                        'whereRaw',
                        [R.s(CustomerInvoice.outstandingSql()) + ' > 0.0005']
                      ),
                      'whereRaw',
                      [R.s(CustomerInvoice.paidSql()) + ' > 0']
                    ),
                    'where',
                    [
                      ($q: any): any =>
                        R.call(R.call($q, 'whereNull', ['due_at']), 'orWhereDate', [
                          'due_at',
                          '>=',
                          R.call(F.now(), 'toDateString', []),
                        ]),
                    ]
                  )
                : _t1 === 'غير مدفوعة'
                  ? R.call(
                      R.call(
                        R.call(
                          R.call($query, 'where', ['status', CustomerInvoice.ISSUED]),
                          'whereRaw',
                          [R.s(CustomerInvoice.outstandingSql()) + ' > 0.0005']
                        ),
                        'whereRaw',
                        [R.s(CustomerInvoice.paidSql()) + ' <= 0']
                      ),
                      'where',
                      [
                        ($q: any): any =>
                          R.call(R.call($q, 'whereNull', ['due_at']), 'orWhereDate', [
                            'due_at',
                            '>=',
                            R.call(F.now(), 'toDateString', []),
                          ]),
                      ]
                    )
                  : R.call($query, 'whereRaw', ['1 = 0'])
    )
  }

  async taxLeft(): Promise<any> {
    return F.round(
      F.max(
        0,
        R.num(R.prop(this, 'tax_total')) +
          R.num(await R.call(R.call(this, 'debitNotes', []), 'sum', ['tax_amount'])) -
          R.num(await R.call(R.call(this, 'creditNotes', []), 'sum', ['tax_amount']))
      ),
      3
    )
  }
}
R.register(CustomerInvoice)
