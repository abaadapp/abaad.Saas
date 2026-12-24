// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class CustomerCreditNote extends R.Model {
  static fqcn = 'App\\Models\\CustomerCreditNote'
  static meta = {
    table: 'customer_credit_notes',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', issued_at: 'date', items: 'array' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CustomerCreditNote',
    foreign: 'customer_credit_note_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get RETURN(): any {
    return R.once(this, 'RETURN', () => 'return')
  }
  static get BASES(): any {
    return R.once(this, 'BASES', () =>
      R.l(CustomerCreditNote.ERROR, CustomerCreditNote.RETURN, CustomerCreditNote.DISCOUNT)
    )
  }
  static get ERROR(): any {
    return R.once(this, 'ERROR', () => 'error')
  }
  static get DISCOUNT(): any {
    return R.once(this, 'DISCOUNT', () => 'discount')
  }
  static get BASIS_LABELS(): any {
    return R.once(this, 'BASIS_LABELS', () =>
      R.m(
        [CustomerCreditNote.ERROR, 'تصحيح خطأ في المبلغ'],
        [CustomerCreditNote.RETURN, 'إرجاع أو إلغاء توريد'],
        [CustomerCreditNote.DISCOUNT, 'خصم بعد البيع']
      )
    )
  }
  static get POINTS_BY_LINES(): any {
    return R.once(this, 'POINTS_BY_LINES', () => 'lines')
  }
  static get POINTS_EARNED(): any {
    return R.once(this, 'POINTS_EARNED', () => 'earned')
  }
  static get POINTS_NONE(): any {
    return R.once(this, 'POINTS_NONE', () => 'none')
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }

  orderLink(): any {
    return R.call(this, 'hasOne', [
      'App\\Models\\CustomerCreditNoteOrder',
      'customer_credit_note_id',
    ])
  }

  revision(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoiceRevision', 'revision_id'])
  }
}
R.register(CustomerCreditNote)
