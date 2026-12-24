// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class StockAdjustment extends R.Model {
  static fqcn = "App\\Models\\StockAdjustment"
  static meta = {"table":"stock_adjustments","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","quantity_delta":"decimal:3","cost_at_time":"decimal:3","adjusted_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\StockAdjustment","foreign":"stock_adjustment_id","fillable":[],"with":[],"appends":[],"events":false}
  static get REASONS(): any { return R.once(this, 'REASONS', () => R.l("تلف", "فقد", "جرد", "إهداء", "تصحيح")) }
  static get STOCKTAKE_LOSS(): any { return R.once(this, 'STOCKTAKE_LOSS', () => "فاقد جرد") }

  branch(): any {

return R.call(this, "belongsTo", ["App\\Models\\Branch"]);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  static async nextNumber($businessId: any): Promise<any> {
let $last: any, $n: any; $businessId = R.int($businessId); 
$last = (await R.call(R.call(StockAdjustment.query().where("business_id", $businessId), "orderByDesc", ["id"]), "value", ["number"]));
$n = (R.t($last) ? (R.int(F.substr($last, 3)) + 1) : 1);
return ("SA-" + R.s(F.str_pad(R.s($n), 6, "0", 0)));
  }
}
R.register(StockAdjustment)
