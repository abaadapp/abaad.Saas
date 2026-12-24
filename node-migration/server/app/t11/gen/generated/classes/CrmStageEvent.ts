// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class CrmStageEvent extends R.Model {
  static fqcn = "App\\Models\\CrmStageEvent"
  static meta = {"table":"crm_stage_events","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at",null],"casts":{"id":"int","created_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CrmStageEvent","foreign":"crm_stage_event_id","fillable":[],"with":[],"appends":[],"events":false}

  lead(): any {

return R.call(this, "belongsTo", ["App\\Models\\CrmLead", "lead_id"]);
  }
}
R.register(CrmStageEvent)
