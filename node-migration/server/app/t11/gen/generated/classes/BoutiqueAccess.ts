// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Boutiques } from './Boutiques.js'
import { Permissions } from './Permissions.js'
import { R, F } from '../../runtime/index.js'

export class BoutiqueAccess {
  static fqcn = "App\\Support\\BoutiqueAccess"
  static get ACTIVITY_SUBJECTS(): any { return R.once(this, 'ACTIVITY_SUBJECTS', () => R.l("boutique_settlement", "boutique")) }

  static async activity($subjectType: any, $text: any, $user: any): Promise<any> {
if ($subjectType != null) $subjectType = R.s($subjectType); if ($text != null) $text = R.s($text); 
$text = R.s($text);
if ((!F.in_array($subjectType, BoutiqueAccess.ACTIVITY_SUBJECTS, true) || R.t((await BoutiqueAccess.read($user))))) {
return $text;
}
return R.s(F.preg_replace(R.l("/ بمبلغ .*$/us", "/^(شرط مرتجع البوتيك [^:]*):.*$/us"), R.l("", "$1"), $text));
  }

  static async hidesSales($user: any, $business: any): Promise<any> {

return (R.t((await BoutiqueAccess.productsOnly($user))) && R.t((await Boutiques.holds($business))));
  }

  static async issue($user: any): Promise<any> {

return (R.t((await BoutiqueAccess.read($user))) && R.t((await R.call($user, "may", [Permissions.BOUTIQUE_SETTLE]))));
  }

  static async productsOnly($user: any): Promise<any> {

return (($user != null) && !R.t((await R.call(F.collect(R.l("orders", "inventory", "expenses", "finance", "reports")), "contains", [(async ($section: any) => { $section = R.s($section); return (await R.call($user, "allows", [$section])) })]))));
  }

  static async read($user: any): Promise<any> {

return (($user != null) && R.t((await R.call($user, "may", [Permissions.BOUTIQUE_DUES]))));
  }
}
R.register(BoutiqueAccess)
