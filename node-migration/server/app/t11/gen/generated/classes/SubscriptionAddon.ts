// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Catalog } from './Catalog.js'
import { R, F } from '../../runtime/index.js'

export class SubscriptionAddon extends R.Model {
  static fqcn = "App\\Models\\SubscriptionAddon"
  static meta = {"table":"subscription_addons","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","monthly_price":"decimal:3","semiannual_price":"decimal:3","yearly_price":"decimal:3","setup_fee":"decimal:3","for_sale":"boolean","for_new_merchants":"boolean"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\SubscriptionAddon","foreign":"subscription_addon_id","fillable":[],"with":[],"appends":[],"events":true}

  static boot$() {

R.on(this, 'creating', (async ($addon: any) => { if (F.blank(R.prop($addon, "code"))) {
R.setProp($addon, "code", (await Catalog.newCode()));
} }));
  }

  entitlements(): any {

return R.call(this, "hasMany", ["App\\Models\\BusinessAddon"]);
  }

  isIntegration(): any {

return R.same(R.prop(this, "kind"), Catalog.KIND_INTEGRATION);
  }

  plans(): any {

return R.call(R.call(R.call(this, "belongsToMany", ["App\\Models\\Plan", "subscription_addon_plans"]), "withPivot", ["mode"]), "withTimestamps", []);
  }

  sectors(): any {

return R.call(R.call(this, "belongsToMany", ["App\\Models\\Sector", "subscription_addon_sectors"]), "withTimestamps", []);
  }
}
R.register(SubscriptionAddon)
