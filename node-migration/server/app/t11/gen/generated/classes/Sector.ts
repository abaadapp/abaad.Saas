// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Sector extends R.Model {
  static fqcn = "App\\Models\\Sector"
  static meta = {"table":"sectors","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","active":"boolean","sort":"integer"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\Sector","foreign":"sector_id","fillable":[],"with":[],"appends":[],"events":false}
  static get ICONS(): any { return R.once(this, 'ICONS', () => R.l("store", "shopping-bag", "shopping-cart", "package", "flower", "gift", "utensils", "coffee", "scissors", "sparkles", "stethoscope", "briefcase", "building", "graduation-cap", "car", "wrench", "truck", "heart")) }
  static get SYSTEMS(): any { return R.once(this, 'SYSTEMS', () => R.m(["abaad", R.m(["name", "نظام أبعاد"], ["name_en", "Abaad"])])) }
  static get CODE_RETAIL(): any { return R.once(this, 'CODE_RETAIL', () => "retail") }

  businesses(): any {

return R.call(this, "hasMany", ["App\\Models\\Business"]);
  }

  plans(): any {

return R.call(this, "hasMany", ["App\\Models\\Plan"]);
  }
}
R.register(Sector)
