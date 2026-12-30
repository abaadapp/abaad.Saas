// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class SignupRequest extends R.Model {
  static fqcn = "App\\Models\\SignupRequest"
  static meta = {"table":"signup_requests","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","payload":"array","total":"decimal:3","renewal_amount":"decimal:3","paid_amount":"decimal:3","approved_at":"datetime","paid_at":"datetime","completed_at":"datetime","cancelled_at":"datetime","settled_at":"datetime","overpaid_amount":"decimal:3","settlement_amount":"decimal:3"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\SignupRequest","foreign":"signup_request_id","fillable":[],"with":[],"appends":[],"events":false}

  assignee(): any {

return R.call(this, "belongsTo", ["App\\Models\\User", "assigned_to"]);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  async currentDocument(): Promise<any> {

return (await R.call(R.call(R.call(this, "documents", []), "where", ["is_current", true]), "first", []));
  }

  documents(): any {

return R.call(R.call(this, "hasMany", ["App\\Models\\SignupRequestDocument"]), "orderByDesc", ["revision"]);
  }

  lead(): any {

return R.call(this, "belongsTo", ["App\\Models\\CrmLead", "crm_lead_id"]);
  }

  plan(): any {

return R.call(this, "belongsTo", ["App\\Models\\Plan"]);
  }
}
R.register(SignupRequest)
