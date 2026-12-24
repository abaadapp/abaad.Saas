// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Domains } from './Domains.js'
import { Storefront } from './Storefront.js'
import { R, F } from '../../runtime/index.js'

export class Portal {
  static fqcn = "App\\Support\\RibbonPortal\\Portal"
  static get PATH(): any { return R.once(this, 'PATH', () => "my") }

  static businessId(): any {
let $c: any, $id: any; 
$c = R.arr(F.config("storefront.ribbon_customer_portal", R.l()));
$id = (R.at($c, "business") ?? null);
return (((((R.at($c, "enabled") ?? false) === true) && R.t(F.is_int($id))) && (R.cmp($id, 0) > 0)) ? $id : null);
  }

  static host(): any {
let $id: any, $label: any; 
$id = F.config("storefront.ribbon_customer_portal.business");
$label = (R.t(F.is_int($id)) ? (R.at(Domains.movedShops(), $id) ?? null) : null);
return (($label == null) ? null : F.strtolower(((R.s($label) + ".") + R.s(Storefront.domain()))));
  }

  static async on($businessId: any): Promise<any> {
if ($businessId != null) $businessId = R.int($businessId); 
return (((($businessId != null) && (R.cmp($businessId, 0) > 0)) && R.same($businessId, Portal.businessId())) && ((await Domains.pinnedLabel($businessId)) != null));
  }

  static url(): any {

return ((("https://" + R.s(Portal.host())) + "/") + R.s(Portal.PATH));
  }
}
R.register(Portal)
