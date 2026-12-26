// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class FinancialCorrection extends R.Model {
  static fqcn = 'App\\Models\\FinancialCorrection'
  static meta = {
    table: 'financial_corrections',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      payload: 'array',
      summary: 'array',
      expected_revision: 'integer',
      decided_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\FinancialCorrection',
    foreign: 'financial_correction_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get PENDING(): any {
    return R.once(this, 'PENDING', () => 'pending')
  }
  static get INVOICE_CANCEL(): any {
    return R.once(this, 'INVOICE_CANCEL', () => 'customer_invoice_cancel')
  }
  static get CREDIT_NOTE(): any {
    return R.once(this, 'CREDIT_NOTE', () => 'customer_credit_note')
  }
  static get STALE(): any {
    return R.once(this, 'STALE', () => 'stale')
  }
  static get INVOICE_REPLACE(): any {
    return R.once(this, 'INVOICE_REPLACE', () => 'customer_invoice_replace')
  }
  static get APPROVED(): any {
    return R.once(this, 'APPROVED', () => 'approved')
  }
  static get REJECTED(): any {
    return R.once(this, 'REJECTED', () => 'rejected')
  }
  static get INVOICE_EDIT(): any {
    return R.once(this, 'INVOICE_EDIT', () => 'customer_invoice_edit')
  }
  static get WITHDRAWN(): any {
    return R.once(this, 'WITHDRAWN', () => 'withdrawn')
  }

  creditNote(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerCreditNote', 'customer_credit_note_id'])
  }

  decider(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\User', 'decided_by'])
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }

  isPending(): any {
    return R.same(R.prop(this, 'status'), FinancialCorrection.PENDING)
  }

  requester(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\User', 'requested_by'])
  }

  revision(): any {
    return R.call(this, 'belongsTo', [
      'App\\Models\\CustomerInvoiceRevision',
      'customer_invoice_revision_id',
    ])
  }
}
R.register(FinancialCorrection)
