// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class BranchTransfer extends R.Model {
  static fqcn = "App\\Models\\BranchTransfer"
  static meta = {"table":"branch_transfers","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","self_approved":"boolean","approved_at":"datetime","prepared_at":"datetime","dispatched_at":"datetime","received_at":"datetime","closed_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\BranchTransfer","foreign":"branch_transfer_id","fillable":[],"with":[],"appends":[],"events":false}
  static get OPEN(): any { return R.once(this, 'OPEN', () => R.l(BranchTransfer.PENDING, BranchTransfer.APPROVED, BranchTransfer.PREPARING, BranchTransfer.IN_TRANSIT, BranchTransfer.DISCREPANCY)) }
  static get PENDING(): any { return R.once(this, 'PENDING', () => "pending") }
  static get APPROVED(): any { return R.once(this, 'APPROVED', () => "approved") }
  static get PREPARING(): any { return R.once(this, 'PREPARING', () => "preparing") }
  static get IN_TRANSIT(): any { return R.once(this, 'IN_TRANSIT', () => "in_transit") }
  static get DISCREPANCY(): any { return R.once(this, 'DISCREPANCY', () => "discrepancy") }
  static get REJECTED(): any { return R.once(this, 'REJECTED', () => "rejected") }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  lines(): any {

return R.call(R.call(this, "hasMany", ["App\\Models\\BranchTransferLine"]), "orderBy", ["id"]);
  }
}
R.register(BranchTransfer)
