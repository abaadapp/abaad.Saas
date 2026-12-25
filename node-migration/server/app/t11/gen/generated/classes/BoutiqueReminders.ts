// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { Boutiques } from './Boutiques.js'
import { Order } from './Order.js'
import { OrderItem } from './OrderItem.js'
import { Boutique } from './Boutique.js'
import { R, F, Carbon } from '../../runtime/index.js'

export class BoutiqueReminders {
  static fqcn = "App\\Support\\BoutiqueReminders"

  static async bellItems($businessId: any): Promise<any> {
let $monthStart: any, $rows: any, $names: any, $items: any, $row: any; $businessId = R.int($businessId); 
if (!R.t(Boutiques.hosts((await Business.query().find($businessId))))) {
return R.l();
}
$monthStart = R.call(Carbon.now(), "startOfMonth", []);
$rows = (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(OrderItem.query(), "join", ["orders", "orders.id", "=", "order_items.order_id"]), "where", ["orders.business_id", $businessId]), "whereIn", ["orders.id", R.call(R.call(R.call(Order.query().where("business_id", $businessId), "sold", []), "where", ["ordered_at", "<", $monthStart]), "select", ["id"])]), "whereNotNull", ["order_items.boutique_id"]), "whereNull", ["order_items.boutique_settlement_id"]), "groupBy", ["order_items.boutique_id"]), "selectRaw", ["order_items.boutique_id as boutique_id, COUNT(*) as items, MIN(orders.ordered_at) as oldest"]), "get", []));
if (R.t(R.call($rows, "isEmpty", []))) {
return R.l();
}
$names = (await R.call(R.call(Boutique.query().where("business_id", $businessId), "whereIn", ["id", (await R.call($rows, "pluck", ["boutique_id"]))]), "pluck", ["name", "id"]));
$items = R.l();
L1: for (const [, v1] of R.each($rows)) {
$row = v1;
if (!(R.at($names, R.prop($row, "boutique_id")) != null)) {
continue L1;
}
$items = R.put($items, [("boutique-unsettled-" + R.s(R.prop($row, "boutique_id")))], R.m(["text", F.__("بوتيك «:name»: مبيعاتٌ من :month لم تُسوَّ بعد — أصدر كشف التسوية للشهر.", R.m(["name", R.at($names, R.prop($row, "boutique_id"))], ["month", R.call(Carbon.parse(R.prop($row, "oldest")), "format", ["Y-m"])]))], ["time", F.__("تسوية بوتيك")], ["icon", "receipt"], ["color", "warning"], ["url", F.route("admin.boutiques.show", R.prop($row, "boutique_id"))]));
}
return $items;
  }
}
R.register(BoutiqueReminders)
