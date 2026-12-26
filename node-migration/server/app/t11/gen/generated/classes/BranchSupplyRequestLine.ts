// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class BranchSupplyRequestLine extends R.Model {
  static fqcn = "App\\Models\\BranchSupplyRequestLine"
  static meta = {"table":"branch_supply_request_lines","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","requested_qty":"integer","approved_qty":"integer"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\BranchSupplyRequestLine","foreign":"branch_supply_request_line_id","fillable":[],"with":[],"appends":[],"events":false}

  request(): any {

return R.call(this, "belongsTo", ["App\\Models\\BranchSupplyRequest", "branch_supply_request_id"]);
  }
}
R.register(BranchSupplyRequestLine)
