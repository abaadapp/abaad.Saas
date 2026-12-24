// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { OrderItem } from './OrderItem.js'
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { Boutique } from './Boutique.js'
import { BoutiqueMoney } from './BoutiqueMoney.js'
import { R, F } from '../../runtime/index.js'
import { Ledger } from '../../native/ledger.js'

export class BoutiqueSaleAccrual {
  static fqcn = "App\\Support\\BoutiqueSaleAccrual"
  static get SOURCE(): any { return R.once(this, 'SOURCE', () => "حصة بوتيك يوم البيع") }
  static get SOLD_BY_BOUTIQUE(): any { return R.once(this, 'SOLD_BY_BOUTIQUE', () => "boutique") }

  static async accrue($order: any, $at: any): Promise<any> {
let $items: any, $bid: any, $since: any, $boutiques: any, $item: any, $decision: any, $account: any, $net: any, $amount: any, $marked: any, $entry: any; 
$items = (await R.call(R.call(R.call(R.call(R.call(OrderItem.query().where("order_id", R.prop($order, "id")), "whereNotNull", ["boutique_id"]), "whereNull", ["boutique_settlement_id"]), "whereNull", ["boutique_accrual_entry_id"]), "orderBy", ["id"]), "get", []));
if (R.t(R.call($items, "isEmpty", []))) {
return null;
}
$bid = R.int(R.prop($order, "business_id"));
$since = (await AccountingPolicies.since($bid, BoutiqueSwitches.SALE_ACCRUAL));
if (($since == null)) {
return null;
}
$boutiques = R.call((await R.call(R.call(Boutique.query().where("business_id", $bid), "whereIn", ["id", R.call((await R.call($items, "pluck", ["boutique_id"])), "unique", [])]), "get", [R.l("id", "accrual_class", "sold_in_name")])), "keyBy", ["id"]);
(await BoutiqueMoney.preloadNetted($items, $bid));
L1: for (const [, v1] of R.each($items)) {
$item = v1;
if (((R.prop($item, "created_at") != null) && R.t(R.call(R.prop($item, "created_at"), "lt", [$since])))) {
continue L1;
}
$decision = (await BoutiqueSaleAccrual.decide((await R.call($boutiques, "get", [R.prop($item, "boutique_id")])), $at));
if (($decision == null)) {
continue L1;
}
$account = R.at($decision, "account");
$net = R.at(BoutiqueMoney.item($item), "net");
if ((R.cmp($net, 0) <= 0)) {
continue L1;
}
$amount = R.div(R.num($net), 1000);
$marked = (await R.call(R.call(R.call(OrderItem.query().whereKey(R.prop($item, "id")), "whereNull", ["boutique_settlement_id"]), "whereNull", ["boutique_accrual_entry_id"]), "update", [R.m(["boutique_accrued", $amount], ["boutique_accrual_class", R.at($decision, "class")])]));
if (($marked !== 1)) {
continue L1;
}
$entry = (await Ledger.post($bid, (R.s(F.__("حصة بوتيك يوم البيع — فاتورة ")) + R.s(R.prop($order, "number"))), R.l(R.m(["account", $account], ["debit", $amount], ["memo", (R.s(R.prop($item, "name")) + R.s(BoutiqueSaleAccrual.tag(R.prop($item, "id"))))]), R.m(["account", "boutique_payable"], ["credit", $amount])), $at, BoutiqueSaleAccrual.SOURCE, R.prop($order, "branch_id"), R.prop($order, "user_id"), $order));
(await R.call(OrderItem.query().whereKey(R.prop($item, "id")), "update", [R.m(["boutique_accrual_entry_id", R.prop($entry, "id")])]));
}
  }

  static async decide($boutique: any, $at: any = null): Promise<any> {
let _t1: any; 
if ((($boutique == null) || R.same(R.prop($boutique, "sold_in_name"), BoutiqueSaleAccrual.SOLD_BY_BOUTIQUE))) {
return null;
}
return (_t1 = (await R.call($boutique, "classAt", [$at])), (R.same(_t1, Boutique.CLASS_AGENT)) ? R.m(["account", "boutique_shares"], ["class", Boutique.CLASS_AGENT]) : (R.same(_t1, Boutique.CLASS_PRINCIPAL)) ? R.m(["account", "consigned_cogs"], ["class", Boutique.CLASS_PRINCIPAL]) : null);
  }

  static tag($itemId: any): any {
$itemId = R.int($itemId); 
return (" · oi:" + R.s($itemId));
  }
}
R.register(BoutiqueSaleAccrual)
