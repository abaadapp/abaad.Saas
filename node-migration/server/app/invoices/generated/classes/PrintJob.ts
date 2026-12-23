// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class PrintJob extends R.Model {
  static fqcn = 'App\\Models\\PrintJob'
  static meta = {
    table: 'print_jobs',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      claimed_at: 'datetime',
      claim_expires_at: 'datetime',
      printed_at: 'datetime',
      requested_at: 'datetime',
      confirmed_at: 'datetime',
      failed_at: 'datetime',
      cancelled_at: 'datetime',
      attempts: 'integer',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\PrintJob',
    foreign: 'print_job_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get CLAIMED(): any {
    return R.once(this, 'CLAIMED', () => 'claimed')
  }
  static get REQUESTED(): any {
    return R.once(this, 'REQUESTED', () => 'requested')
  }
  static get KIND_INVOICE_INTERNAL(): any {
    return R.once(this, 'KIND_INVOICE_INTERNAL', () => 'customer_invoice_internal')
  }
  static get PENDING(): any {
    return R.once(this, 'PENDING', () => 'pending')
  }
  static get FAILED(): any {
    return R.once(this, 'FAILED', () => 'failed')
  }
  static get CANCELLED(): any {
    return R.once(this, 'CANCELLED', () => 'cancelled')
  }
  static get PRINTED(): any {
    return R.once(this, 'PRINTED', () => 'printed')
  }
}
R.register(PrintJob)
