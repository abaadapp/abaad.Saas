// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Permissions } from './Permissions.js'
import { R, F } from '../../runtime/index.js'

export class CustomAlert extends R.Model {
  static fqcn = "App\\Models\\CustomAlert"
  static meta = {"table":"custom_alerts","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","threshold":"decimal:3","due_at":"datetime","active":"boolean"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CustomAlert","foreign":"custom_alert_id","fillable":[],"with":[],"appends":[],"events":false}
  static get URL_OVERRIDES(): any { return R.once(this, 'URL_OVERRIDES', () => R.m(["reports", "admin.reports.sales"], ["profitability", "admin.profitability.index"])) }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  url(): any {
let $name: any; 
$name = (R.at(CustomAlert.URL_OVERRIDES, R.prop(this, "section")) ?? (R.at(Permissions.ROUTES, R.prop(this, "section")) ?? "admin.dashboard"));
return F.route($name);
  }
}
R.register(CustomAlert)
