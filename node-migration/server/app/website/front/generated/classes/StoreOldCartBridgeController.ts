// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Business } from './Business.js'
import { Domains } from './Domains.js'
import { R, F } from '../../runtime/index.js'

export class StoreOldCartBridgeController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Store\\StoreOldCartBridgeController"
  static sig: Record<string, string[]> = {"__invoke":["*request","business"]}

  async __invoke($request: any, $business: any): Promise<any> {
let $shop: any, $bridge: any; $business = R.int($business); 
$shop = (await R.call(R.call(Business.query(), "select", [R.l("id", "site_slug")]), "find", [$business]));
$bridge = (($shop == null) ? null : (await Domains.oldCartBridge(R.int(R.prop($shop, "id")))));
F.abort_if((($bridge == null) || !R.same(R.call($request, "getSchemeAndHttpHost", []), R.at($bridge, "from"))), 404);
return (await R.call((await R.call((await R.call(R.call(F.response(), "view", ["store.cart-bridge", R.m(["key", ("ribbon-cart:" + R.s(R.prop($shop, "id")))], ["to", R.at($bridge, "to")])]), "header", ["Content-Security-Policy", ("" + "frame-ancestors " + R.s(R.at($bridge, "to")))])), "header", ["Cache-Control", "no-store, private"])), "header", ["X-Robots-Tag", "noindex, nofollow"]));
  }
}
R.register(StoreOldCartBridgeController)
