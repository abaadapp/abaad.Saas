// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Sectors } from './Sectors.js'
import { R, F, DomainException } from '../../runtime/index.js'

export class Plan extends R.Model {
  static fqcn = "App\\Models\\Plan"
  static meta = {"table":"plans","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","features":"array","capabilities":"array","is_popular":"boolean","monthly_price":"decimal:3","semiannual_price":"decimal:3","yearly_price":"decimal:3","for_new_subscriptions":"boolean","for_combined":"boolean"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\Plan","foreign":"plan_id","fillable":[],"with":[],"appends":[],"events":true}
  static get CODE_BASIC(): any { return R.once(this, 'CODE_BASIC', () => "basic") }
  static get BASIC_CODES(): any { return R.once(this, 'BASIC_CODES', () => R.l(Plan.CODE_BASIC, Plan.CODE_ECOMMERCE)) }
  static get CODE_ECOMMERCE(): any { return R.once(this, 'CODE_ECOMMERCE', () => "ecommerce_basic") }

  static boot$() {

R.on(this, 'creating', (async ($plan: any) => { if (F.blank(R.prop($plan, "sector_id"))) {
R.setProp($plan, "sector_id", R.prop((await Sectors.retail()), "id"));
} }));
R.on(this, 'updating', (async ($plan: any) => { if ((R.t(R.call($plan, "isDirty", ["sector_id"])) && R.t((await R.call(R.call($plan, "businesses", []), "exists", []))))) {
R.raise(new DomainException(F.__("على هذه الباقة شركات — لا تُنقل إلى قطاعٍ آخر.")));
} }));
  }

  businesses(): any {

return R.call(this, "hasMany", ["App\\Models\\Business"]);
  }

  static cyclePrices($monthly: any, $semiannual: any, $yearly: any): any {

return R.m(["monthly", R.num($monthly)], ["semiannual", (($semiannual == null) ? F.round((R.num($monthly) * 6), 3) : R.num($semiannual))], ["yearly", R.num($yearly)]);
  }

  isBasic(): any {

return F.in_array(R.prop(this, "code"), Plan.BASIC_CODES, true);
  }

  nameIn($language: any): any {
let $en: any; $language = R.s($language); 
$en = F.trim(R.s(R.prop(this, "name_en")));
return ((($language === "en") && ($en !== "")) ? $en : R.s(R.prop(this, "name")));
  }

  scopeOffered($query: any): any {

return R.call($query, "where", ["for_new_subscriptions", true]);
  }

  sector(): any {

return R.call(this, "belongsTo", ["App\\Models\\Sector"]);
  }
}
R.register(Plan)
