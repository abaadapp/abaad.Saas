// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Sectors } from './Sectors.js'
import { PricingPolicy } from './PricingPolicy.js'
import { R, F, ValidationException, Storage } from '../../runtime/index.js'

export class Business extends R.Model {
  static fqcn = "App\\Models\\Business"
  static meta = {"table":"businesses","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","starts_at":"date","ends_at":"date","is_demo":"boolean","identity_confirmed_at":"datetime","boutiques_enabled":"boolean","gift_orders_enabled":"boolean","order_notes_and_edits_enabled":"boolean","thermal_delivery_note_enabled":"boolean","customer_invoice_preparation_enabled":"boolean","customer_invoice_preparation_enabled_at":"datetime","whatsapp_conversations_enabled":"boolean","whatsapp_inbox_enabled":"boolean","whatsapp_shared_allowed":"boolean"},"defaults":{"is_demo":false},"softDeletes":false,"morph":"App\\Models\\Business","foreign":"business_id","fillable":[],"with":[],"appends":[],"events":true}
  static get AWAITING_PAYMENT(): any { return R.once(this, 'AWAITING_PAYMENT', () => "بانتظار السداد") }
  static get SOURCE_SELF_SIGNUP(): any { return R.once(this, 'SOURCE_SELF_SIGNUP', () => "self_signup") }
  static get THEMES(): any { return R.once(this, 'THEMES', () => R.l(Business.THEME_RIBBON)) }
  static get SOURCE_PLATFORM_MANUAL(): any { return R.once(this, 'SOURCE_PLATFORM_MANUAL', () => "platform_manual") }
  static get THEME_RIBBON(): any { return R.once(this, 'THEME_RIBBON', () => "ribbon") }

  static boot$() {

R.on(this, 'saving', (async ($business: any) => { if (((R.t(R.call($business, "isDirty", ["plan_id"])) || R.t(R.call($business, "isDirty", ["sector_id"]))) && !R.t((await Sectors.fits(R.prop($business, "sector_id"), R.prop($business, "plan_id")))))) {
R.raise(ValidationException.withMessages(R.m(["plan_id", Sectors.refusal()])));
} }));
R.on(this, 'creating', (async ($business: any) => { if (F.blank(R.prop($business, "pricing_policy"))) {
R.setProp($business, "pricing_policy", (await PricingPolicy.forNewMerchant()));
}
if (F.blank(R.prop($business, "sector_id"))) {
R.setProp($business, "sector_id", (await Sectors.forNew(R.prop($business, "plan_id"))));
} }));
  }

  addons(): any {

return R.call(this, "hasMany", ["App\\Models\\BusinessAddon"]);
  }

  branches(): any {

return R.call(this, "hasMany", ["App\\Models\\Branch"]);
  }

  customers(): any {

return R.call(this, "hasMany", ["App\\Models\\Customer"]);
  }

  expenses(): any {

return R.call(this, "hasMany", ["App\\Models\\Expense"]);
  }

  getLogoAttribute($value: any): any {

if (!R.t($value)) {
return null;
}
if (F.str_starts_with($value, "http")) {
return $value;
}
return Storage.url($value);
  }

  invoices(): any {

return R.call(this, "hasMany", ["App\\Models\\Invoice"]);
  }

  orders(): any {

return R.call(this, "hasMany", ["App\\Models\\Order"]);
  }

  plan(): any {

return R.call(this, "belongsTo", ["App\\Models\\Plan"]);
  }

  products(): any {

return R.call(this, "hasMany", ["App\\Models\\Product"]);
  }

  scopeDemo($query: any): any {

return R.call($query, "where", ["is_demo", true]);
  }

  scopeLive($query: any): any {

return R.call(R.call(R.call($query, "real", []), "whereNotIn", ["status", R.l("معطل", "معطّل")]), "where", [(($q: any): any => R.call(R.call($q, "whereNull", ["ends_at"]), "orWhere", ["ends_at", ">=", R.call(F.now(), "startOfDay", [])]))]);
  }

  scopeReal($query: any): any {

return R.call($query, "where", ["is_demo", false]);
  }

  scopeSelfSignup($query: any): any {

return R.call(R.call($query, "real", []), "where", ["registration_source", Business.SOURCE_SELF_SIGNUP]);
  }

  scopeSubscribed($query: any): any {

return R.call(R.call($query, "live", []), "whereExists", [(($q: any): any => R.call(R.call(R.call(R.call($q, "selectRaw", ["1"]), "from", ["invoices"]), "whereColumn", ["invoices.business_id", "businesses.id"]), "where", ["invoices.status", "مدفوعة"]))]);
  }

  scopeTrialing($query: any): any {

return R.call(R.call($query, "live", []), "whereNotExists", [(($q: any): any => R.call(R.call(R.call(R.call($q, "selectRaw", ["1"]), "from", ["invoices"]), "whereColumn", ["invoices.business_id", "businesses.id"]), "where", ["invoices.status", "مدفوعة"]))]);
  }

  sector(): any {

return R.call(this, "belongsTo", ["App\\Models\\Sector"]);
  }

  storefrontTheme(): any {

return (F.in_array(R.prop(this, "storefront_theme"), Business.THEMES, true) ? R.prop(this, "storefront_theme") : null);
  }

  users(): any {

return R.call(this, "hasMany", ["App\\Models\\User"]);
  }
}
R.register(Business)
