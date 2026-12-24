// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StockAdjustment } from './StockAdjustment.js'
import { R, F } from '../../runtime/index.js'

export class Waste {
  static fqcn = "App\\Support\\Waste"
  static get REASONS(): any { return R.once(this, 'REASONS', () => R.l("تلف", "فقد")) }
  static get STOCKTAKE_REASON(): any { return R.once(this, 'STOCKTAKE_REASON', () => StockAdjustment.STOCKTAKE_LOSS) }
  static get LEGACY_REASONS(): any { return R.once(this, 'LEGACY_REASONS', () => R.l("هالك", "تالف")) }

  static all(): any {

return F.array_merge(Waste.REASONS, R.l(Waste.STOCKTAKE_REASON), Waste.LEGACY_REASONS);
  }

  static isWaste($reason: any): any {
if ($reason != null) $reason = R.s($reason); 
return F.in_array(R.s($reason), Waste.all(), true);
  }

  static normalizeDelta($reason: any, $delta: any): any {
if ($reason != null) $reason = R.s($reason); $delta = R.num($delta); 
return (R.t(Waste.isWaste($reason)) ? (-F.abs($delta)) : $delta);
  }
}
R.register(Waste)
