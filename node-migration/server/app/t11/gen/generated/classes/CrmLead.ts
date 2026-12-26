// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Crm } from './Crm.js'
import { R } from '../../runtime/index.js'

export class CrmLead extends R.Model {
  static fqcn = "App\\Models\\CrmLead"
  static meta = {"table":"crm_leads","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","tags":"array","branches_count":"integer","expected_value":"decimal:3","assigned_at":"datetime","first_contact_at":"datetime","last_contact_at":"datetime","next_follow_up_at":"datetime","converted_at":"datetime","whatsapp_window_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CrmLead","foreign":"crm_lead_id","fillable":[],"with":[],"appends":[],"events":false}

  assignee(): any {

return R.call(this, "belongsTo", ["App\\Models\\User", "assigned_to"]);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business", "converted_business_id"]);
  }

  displayName(): any {
let _t1: any, _t2: any, _t3: any; 
return R.s((R.t(_t1 = (R.t(_t2 = R.prop(this, "name")) ? _t2 : R.prop(this, "business_name"))) ? _t1 : (R.t(_t3 = R.prop(this, "phone_raw")) ? _t3 : R.prop(this, "phone"))));
  }

  messages(): any {

return R.call(this, "hasMany", ["App\\Models\\CrmMessage", "lead_id"]);
  }

  notes(): any {

return R.call(this, "hasMany", ["App\\Models\\CrmNote", "lead_id"]);
  }

  plan(): any {

return R.call(this, "belongsTo", ["App\\Models\\Plan", "interested_plan_id"]);
  }

  scopeOpen($q: any): any {

return R.call($q, "where", ["status", Crm.ACTIVE]);
  }

  tasks(): any {

return R.call(this, "hasMany", ["App\\Models\\CrmTask", "lead_id"]);
  }
}
R.register(CrmLead)
