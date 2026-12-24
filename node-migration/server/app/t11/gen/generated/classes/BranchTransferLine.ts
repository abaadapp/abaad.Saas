// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class BranchTransferLine extends R.Model {
  static fqcn = "App\\Models\\BranchTransferLine"
  static meta = {"table":"branch_transfer_lines","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","requested_qty":"integer","approved_qty":"integer","sent_qty":"integer","received_qty":"integer","lost_qty":"integer","returned_qty":"integer","late_qty":"integer","unit_cost":"decimal:3"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\BranchTransferLine","foreign":"branch_transfer_line_id","fillable":[],"with":[],"appends":[],"events":false}

  outstanding(): any {

return F.max(0, ((((R.int(R.prop(this, "sent_qty")) - R.int(R.prop(this, "received_qty"))) - R.num(R.prop(this, "lost_qty"))) - R.num(R.prop(this, "returned_qty"))) - R.num(R.prop(this, "late_qty"))));
  }
}
R.register(BranchTransferLine)
