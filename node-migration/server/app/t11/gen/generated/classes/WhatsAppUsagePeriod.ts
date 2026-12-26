// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppUsagePeriod extends R.Model {
  static fqcn = "App\\Models\\WhatsAppUsagePeriod"
  static meta = {"table":"whatsapp_usage_periods","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppUsagePeriod","foreign":"whats_app_usage_period_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }
}
R.register(WhatsAppUsagePeriod)
