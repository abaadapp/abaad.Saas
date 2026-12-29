// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { JournalEntry } from './JournalEntry.js'
import { Order } from './Order.js'
import { R } from '../../render/runtime.js'

export class Transaction extends R.Model {
  static fqcn = 'App\\Models\\Transaction'
  static meta = {
    table: 'transactions',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', amount: 'decimal:3', occurred_at: 'datetime', deleted_at: 'datetime' },
    defaults: {},
    softDeletes: true,
    morph: 'App\\Models\\Transaction',
    foreign: 'transaction_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get SUPPLIER_PAYMENT(): any {
    return R.once(this, 'SUPPLIER_PAYMENT', () => 'supplier_payment')
  }
  static get ORDER_REFUND(): any {
    return R.once(this, 'ORDER_REFUND', () => 'order_refund')
  }
  static get SALE(): any {
    return R.once(this, 'SALE', () => 'sale')
  }
  static get WEB_SALE(): any {
    return R.once(this, 'WEB_SALE', () => 'web_sale')
  }
  static get ORDER_BALANCE(): any {
    return R.once(this, 'ORDER_BALANCE', () => 'order_balance')
  }
  static get CUSTOMER_COLLECTION(): any {
    return R.once(this, 'CUSTOMER_COLLECTION', () => 'customer_collection')
  }
  static get BOUTIQUE_SHEET(): any {
    return R.once(this, 'BOUTIQUE_SHEET', () => 'boutique_sheet')
  }
  static get BOUTIQUE_PIECES(): any {
    return R.once(this, 'BOUTIQUE_PIECES', () => 'boutique_pieces')
  }
  static get BOUTIQUE_REFUND(): any {
    return R.once(this, 'BOUTIQUE_REFUND', () => 'boutique_refund')
  }
  static get BOUTIQUE_CLAIM(): any {
    return R.once(this, 'BOUTIQUE_CLAIM', () => 'boutique_claim')
  }
  static get BOUTIQUE_HELD(): any {
    return R.once(this, 'BOUTIQUE_HELD', () => 'boutique_held')
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  customerPayment(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerPayment'])
  }

  async isCancelled(): Promise<any> {
    if (
      R.same(R.prop(this, 'kind'), Transaction.SUPPLIER_PAYMENT) &&
      R.prop(this, 'journal_entry_id') != null
    ) {
      return await R.call(
        JournalEntry.query().where('reverses_id', R.prop(this, 'journal_entry_id')),
        'exists',
        []
      )
    }
    if (
      R.prop(this, 'customer_payment_id') != null &&
      R.prop(await R.prop(this, 'customerPayment'), 'cancelled_at') != null
    ) {
      return true
    }
    return (
      R.prop(this, 'order_id') != null &&
      R.same(R.prop(await R.prop(this, 'order'), 'status'), Order.CANCELLED)
    )
  }

  order(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Order'])
  }

  scopeNotCancelled($query: any): any {
    return R.call(
      R.call(
        R.call($query, 'whereDoesntHave', [
          'order',
          ($q: any): any => R.call($q, 'where', ['status', Order.CANCELLED]),
        ]),
        'whereDoesntHave',
        ['customerPayment', ($q: any): any => R.call($q, 'whereNotNull', ['cancelled_at'])]
      ),
      'where',
      [
        ($w: any): any =>
          R.call(
            R.call(
              R.call($w, 'where', ['kind', '!=', Transaction.SUPPLIER_PAYMENT]),
              'orWhereNull',
              ['kind']
            ),
            'orWhereNotExists',
            [
              ($r: any): any =>
                R.call(
                  R.call(R.call($r, 'selectRaw', ['1']), 'from', ['journal_entries as rev']),
                  'whereColumn',
                  [
                    'rev.reverses_id',
                    R.s(R.call(R.call($w, 'getModel', []), 'getTable', [])) + '.journal_entry_id',
                  ]
                ),
            ]
          ),
      ]
    )
  }
}
R.register(Transaction)
