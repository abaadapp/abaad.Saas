// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class Roles {
  static fqcn = "App\\Support\\Roles"
  static get PLATFORM(): any { return R.once(this, 'PLATFORM', () => R.l("super_admin", "platform_sales")) }
  static get LABELS(): any { return R.once(this, 'LABELS', () => R.m(["super_admin", "مدير المنصة"], ["platform_sales", "مبيعات المنصة"], ["admin", "مدير نشاط"], ["manager", "مدير فرع"], ["accountant", "محاسب"], ["inventory", "مسؤول مخزون"], ["sales", "موظف مبيعات"], ["delivery", "مندوب توصيل"], ["cashier", "كاشير"])) }
  static get STAFF(): any { return R.once(this, 'STAFF', () => R.l("manager", "accountant", "inventory", "sales", "delivery", "cashier")) }

  static label($role: any): any {
if ($role != null) $role = R.s($role); 
return ((R.at(Roles.LABELS, $role) != null) ? F.__(R.at(Roles.LABELS, $role)) : R.s($role));
  }

  static name($role: any): any {
$role = R.s($role); 
return (R.at(Roles.LABELS, $role) ?? $role);
  }

  static staffNames(): any {

return R.call(R.call(F.collect(Roles.STAFF), "mapWithKeys", [(($key: any): any => R.m([$key, R.at(Roles.LABELS, $key)]))]), "all", []);
  }
}
R.register(Roles)
