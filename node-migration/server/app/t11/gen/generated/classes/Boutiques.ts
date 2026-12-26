// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BoutiqueSettlement } from './BoutiqueSettlement.js'
import { JournalEntry } from './JournalEntry.js'
import { Boutique } from './Boutique.js'
import { BoutiqueMoney } from './BoutiqueMoney.js'
import { BoutiquePolicy } from './BoutiquePolicy.js'
import { R, F } from '../../runtime/index.js'

export class Boutiques {
  static fqcn = "App\\Support\\Boutiques"
  static get CONSIGNED_COST(): any { return R.once(this, 'CONSIGNED_COST', () => 0) }
  static get ACCRUAL(): any { return R.once(this, 'ACCRUAL', () => "استحقاق بوتيك") }

  static async accrual($expense: any): Promise<any> {
let $settlement: any; 
$settlement = (await R.call(R.call(BoutiqueSettlement.query().where("business_id", R.prop($expense, "business_id")), "where", ["expense_id", R.prop($expense, "id")]), "value", ["id"]));
if (($settlement == null)) {
return null;
}
return (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(JournalEntry.query().where("business_id", R.prop($expense, "business_id")), "where", ["sourceable_type", "App\\Models\\BoutiqueSettlement"]), "where", ["sourceable_id", $settlement]), "where", ["source", Boutiques.ACCRUAL]), "where", ["posted", true]), "whereNull", ["reverses_id"]), "whereNull", ["reversed_at"]), "first", []));
  }

  static async accrued($expense: any): Promise<any> {

return (((await Boutiques.accrual($expense)) != null) || R.t((await R.call(R.call(R.call(BoutiqueSettlement.query().where("business_id", R.prop($expense, "business_id")), "where", ["expense_id", R.prop($expense, "id")]), "where", ["accrued_at_sale", ">", 0]), "exists", []))));
  }

  static async attribute($businessId: any, $lines: any): Promise<any> {
let $ids: any, $boutiques: any, $rule: any, $policy: any, $out: any, $i: any, $l: any, $b: any, $variant: any, $agreement: any; $businessId = R.int($businessId); 
$ids = R.call(R.call(R.call(R.call(F.collect($lines), "map", [(($l: any): any => R.int((R.prop((R.at($l, "product") ?? null), "boutique_id") ?? 0)))]), "filter", [(($id: any): any => (R.cmp($id, 0) > 0))]), "unique", []), "values", []);
if (R.t(R.call($ids, "isEmpty", []))) {
return F.array_fill(0, F.count($lines), null);
}
$boutiques = R.call((await R.call(R.call(Boutique.query().where("business_id", $businessId), "whereIn", ["id", R.call($ids, "all", [])]), "get", [])), "keyBy", ["id"]);
$rule = (await BoutiqueMoney.rule($businessId));
$policy = (await BoutiquePolicy.on($businessId));
$out = R.l();
L1: for (const [k1, v1] of R.each(F.array_values($lines))) {
$i = k1;
$l = v1;
$b = (await R.call($boutiques, "get", [R.int((R.prop((R.at($l, "product") ?? null), "boutique_id") ?? 0))]));
$variant = (R.at($l, "variant") ?? null);
$agreement = ((R.t($policy) && ($b != null)) ? (await BoutiquePolicy.applying($businessId, (R.at($l, "product") ?? null), (R.t(F.is_object($variant)) ? R.int(R.prop($variant, "id")) : (F.is_numeric($variant) ? R.int($variant) : null)))) : null);
$out = R.put($out, [$i], R.cp((($b == null) ? null : R.m(["id", R.int(R.prop($b, "id"))], ["name", R.s(R.prop($b, "name"))], ["rate", F.round(R.num(R.prop($b, "commission_rate")), 2)], ["vat", (await BoutiqueMoney.vatInside($businessId, (R.at($l, "product") ?? null), $rule))], ["agreed", (($agreement == null) ? null : F.round(R.num(R.prop($agreement, "price")), 3))], ["agreement", ((R.prop($agreement, "id") == null) ? null : R.int(R.prop($agreement, "id")))], ["policy", (R.t($policy) ? BoutiquePolicy.COLLECTED : null)]))));
}
return $out;
  }

  static async holds($business: any): Promise<any> {

if (($business == null)) {
return false;
}
return (R.t(Boutiques.hosts($business)) || R.t((await R.call(Boutique.query().where("business_id", R.prop($business, "id")), "exists", []))));
  }

  static hosts($business: any): any {

return R.t((R.prop($business, "boutiques_enabled") ?? false));
  }

  static itemColumns($at: any, $cost: any): any {
$cost = R.num($cost); 
if (($at == null)) {
return R.m(["boutique_id", null], ["boutique_name", null], ["boutique_rate", null], ["boutique_vat_rate", null], ["boutique_agreed_price", null], ["boutique_price_agreement_id", null], ["boutique_policy", null], ["cost", $cost]);
}
return R.m(["boutique_id", R.at($at, "id")], ["boutique_name", R.at($at, "name")], ["boutique_rate", R.at($at, "rate")], ["boutique_vat_rate", (R.at($at, "vat") ?? null)], ["boutique_agreed_price", (R.at($at, "agreed") ?? null)], ["boutique_price_agreement_id", (R.at($at, "agreement") ?? null)], ["boutique_policy", (R.at($at, "policy") ?? null)], ["cost", Boutiques.CONSIGNED_COST]);
  }
}
R.register(Boutiques)
