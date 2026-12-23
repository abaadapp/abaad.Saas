// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppContact extends R.Model {
  static fqcn = "App\\Models\\WhatsAppContact"
  static meta = {"table":"whatsapp_contacts","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","removed_at":"datetime","synced_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppContact","foreign":"whats_app_contact_id","fillable":[],"with":[],"appends":[],"events":false}
}
R.register(WhatsAppContact)
