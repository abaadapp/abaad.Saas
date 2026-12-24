// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppBillingEvent extends R.Model {
  static fqcn = "App\\Models\\WhatsAppBillingEvent"
  static meta = {"table":"whatsapp_billing_events","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at",null],"casts":{"id":"int","data":"array","created_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppBillingEvent","foreign":"whats_app_billing_event_id","fillable":[],"with":[],"appends":[],"events":false}
}
R.register(WhatsAppBillingEvent)
