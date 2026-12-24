// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, Cache } from '../../runtime/index.js'

export class LiveStamp {
  static fqcn = 'App\\Support\\LiveStamp'
  static get QUIET(): any {
    return R.once(this, 'QUIET', () =>
      R.l(
        'sessions',
        'cache',
        'cache_locks',
        'jobs',
        'job_batches',
        'failed_jobs',
        'password_reset_tokens',
        'password_recovery_challenges',
        'password_recovery_otps',
        'personal_access_tokens',
        'notification_states',
        'dismissed_notifications',
        'pos_devices',
        'pos_peripherals',
        'print_jobs',
        'customer_portal_sessions',
        'support_conversations',
        'support_messages',
        'support_reads',
        'support_attachments',
        'crm_reads',
        'crm_messages',
        'crm_notes',
        'crm_tasks',
        'crm_stage_events',
        'crm_attachments',
        'crm_ai_feedback',
        'crm_website_inquiry_reads',
        'whatsapp_chat_reads',
        'whatsapp_chat_messages',
        'whatsapp_chat_attachments',
        'whatsapp_chats',
        'whatsapp_inbound_messages',
        'whatsapp_messages',
        'whatsapp_contacts',
        'whatsapp_order_sessions',
        'instagram_events'
      )
    )
  }
  static get GLOBAL_LOUD(): any {
    return R.once(this, 'GLOBAL_LOUD', () =>
      R.l(
        'orders',
        'order_items',
        'order_edits',
        'store_payment_intents',
        'customer_invoices',
        'customer_invoice_items',
        'customer_invoice_orders',
        'customer_payments',
        'customer_payment_allocations',
        'customer_payment_links',
        'customer_credit_notes',
        'customer_debit_notes',
        'customers',
        'point_transactions',
        'coupon_redemptions',
        'transactions',
        'journal_entries',
        'journal_lines',
        'expenses',
        'expense_prepaid_releases',
        'payroll_runs',
        'payroll_lines',
        'payroll_payments',
        'branch_stocks',
        'inventory_movements',
        'stock_adjustments',
        'supplier_invoices',
        'purchase_orders',
        'boutique_settlements',
        'boutique_invoice_lines',
        'paymob_settlements'
      )
    )
  }
  static get PREFIX(): any {
    return R.once(this, 'PREFIX', () => 'live-stamp:')
  }
  static get _dirty(): any {
    return R.sget(this, 'dirty', () => R.l())
  }
  static set _dirty(v: any) {
    R.sset(this, 'dirty', v)
  }

  static current($businessId: any): any {
    let $values: any
    $businessId = R.int($businessId)
    try {
      $values = Cache.many(
        R.l(R.s(LiveStamp.PREFIX) + R.s($businessId), R.s(LiveStamp.PREFIX) + '0')
      )
    } catch (err: any) {
      err = R.caught(err)
      {
        return '0.0'
      }
    }
    return (
      R.s(R.at($values, R.s(LiveStamp.PREFIX) + R.s($businessId)) ?? '0') +
      '.' +
      R.s(R.at($values, R.s(LiveStamp.PREFIX) + '0') ?? '0')
    )
  }

  static pending($businessId: any): any {
    $businessId = R.int($businessId)
    return R.at(LiveStamp._dirty, $businessId) != null || R.at(LiveStamp._dirty, 0) != null
  }

  static writtenTable($sql: any): any {
    let $m: any
    $sql = R.s($sql)
    if (
      R.t(
        F.preg_match(
          '/^\\s*(?:insert\\s+(?:or\\s+\\w+\\s+)?into|update|delete\\s+from)\\s+[`"\\[]?(\\w+)/i',
          $sql,
          (m: any) => ($m = m)
        )
      )
    ) {
      return F.strtolower(R.at($m, 1))
    }
    return null
  }
}
R.register(LiveStamp)
