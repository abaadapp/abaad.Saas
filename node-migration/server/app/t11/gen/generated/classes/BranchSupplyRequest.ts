// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class BranchSupplyRequest extends R.Model {
  static fqcn = "App\\Models\\BranchSupplyRequest"
  static meta = {"table":"branch_supply_requests","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","decided_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\BranchSupplyRequest","foreign":"branch_supply_request_id","fillable":[],"with":[],"appends":[],"events":false}
  static get PENDING(): any { return R.once(this, 'PENDING', () => "pending") }

  branch(): any {

return R.call(this, "belongsTo", ["App\\Models\\Branch"]);
  }

  lines(): any {

return R.call(R.call(this, "hasMany", ["App\\Models\\BranchSupplyRequestLine"]), "orderBy", ["id"]);
  }
}
R.register(BranchSupplyRequest)
