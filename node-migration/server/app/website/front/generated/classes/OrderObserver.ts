// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, DB } from '../../runtime/index.js'
import { OrderStatusChanged } from '../../native/events.js'

export class OrderObserver {
  static fqcn = "App\\Observers\\OrderObserver"

  async announce($order: any, $from: any, $to: any): Promise<any> {
if ($from != null) $from = R.s($from); $to = R.s($to); 
(await DB.afterCommit((async () => (await OrderStatusChanged.dispatch($order, $from, $to)))));
  }

  async created($order: any): Promise<any> {

if (R.t(R.prop($order, "is_held"))) {
return null;
}
(await this.announce($order, null, R.s(R.prop($order, "status"))));
  }

  async updated($order: any): Promise<any> {

if ((!R.t(R.call($order, "wasChanged", ["status"])) || R.t(R.prop($order, "is_held")))) {
return null;
}
(await this.announce($order, R.call($order, "getOriginal", ["status"]), R.s(R.prop($order, "status"))));
  }
}
R.register(OrderObserver)
