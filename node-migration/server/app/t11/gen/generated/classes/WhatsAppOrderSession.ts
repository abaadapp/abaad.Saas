// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class WhatsAppOrderSession extends R.Model {
  static fqcn = "App\\Models\\WhatsAppOrderSession"
  static meta = {"table":"whatsapp_order_sessions","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","cart":"array","details":"array","context":"array","total":"decimal:3","seq":"integer","last_activity_at":"datetime","confirmed_at":"datetime","paid_at":"datetime","closed_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppOrderSession","foreign":"whats_app_order_session_id","fillable":[],"with":[],"appends":[],"events":false}
  static get CANCELLED(): any { return R.once(this, 'CANCELLED', () => "cancelled") }
  static get PAID(): any { return R.once(this, 'PAID', () => "paid") }
  static get NEEDS_HUMAN(): any { return R.once(this, 'NEEDS_HUMAN', () => "needs_human") }
  static get AWAITING_PAYMENT(): any { return R.once(this, 'AWAITING_PAYMENT', () => "awaiting_payment") }
  static get CONFIRMING(): any { return R.once(this, 'CONFIRMING', () => "confirming") }
  static get OPEN(): any { return R.once(this, 'OPEN', () => R.l(WhatsAppOrderSession.COLLECTING, WhatsAppOrderSession.CONFIRMING, WhatsAppOrderSession.AWAITING_PAYMENT, WhatsAppOrderSession.NEEDS_HUMAN)) }
  static get COLLECTING(): any { return R.once(this, 'COLLECTING', () => "collecting") }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  chat(): any {

return R.call(this, "belongsTo", ["App\\Models\\WhatsAppChat", "chat_id"]);
  }

  customer(): any {

return R.call(this, "belongsTo", ["App\\Models\\Customer"]);
  }

  invoice(): any {

return R.call(this, "belongsTo", ["App\\Models\\CustomerInvoice", "customer_invoice_id"]);
  }

  isOpen(): any {

return F.in_array(R.prop(this, "state"), WhatsAppOrderSession.OPEN, true);
  }

  paymentLink(): any {

return R.call(this, "belongsTo", ["App\\Models\\CustomerPaymentLink", "payment_link_id"]);
  }
}
R.register(WhatsAppOrderSession)
