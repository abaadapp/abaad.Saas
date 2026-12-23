// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class Blueprints {
  static fqcn = "App\\Support\\Website\\Blueprints"
  static get STORE(): any { return R.once(this, 'STORE', () => "store") }
  static get CATALOG(): any { return R.once(this, 'CATALOG', () => "catalog") }
  static get GOALS(): any { return R.once(this, 'GOALS', () => R.m([Blueprints.STORE, R.m(["label", "بيع المنتجات"], ["hint", "متجرٌ كامل: منتجات وسلّة وطلبٌ ودفع"], ["icon", "shopping-bag"])], [Blueprints.CATALOG, R.m(["label", "عرض المنتجات بلا طلب"], ["hint", "يرى الزائر منتجاتك وأسعارك ويطلب عبر واتساب"], ["icon", "layout-grid"])], [Blueprints.PROFILE, R.m(["label", "موقع تعريفي"], ["hint", "من نحن وماذا نقدّم وأين نحن — بلا متجر"], ["icon", "building-2"])])) }
  static get PROFILE(): any { return R.once(this, 'PROFILE', () => "profile") }

  static goal($goal: any): any {
if ($goal != null) $goal = R.s($goal); 
return ((($goal != null) && (R.at(Blueprints.GOALS, $goal) != null)) ? $goal : Blueprints.STORE);
  }

  static hasCatalogue($goal: any): any {
$goal = R.s($goal); 
return F.in_array(Blueprints.goal($goal), R.l(Blueprints.STORE, Blueprints.CATALOG), true);
  }
}
R.register(Blueprints)
