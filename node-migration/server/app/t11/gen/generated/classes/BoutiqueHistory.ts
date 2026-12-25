// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Boutique } from './Boutique.js'
import { Order } from './Order.js'
import { OrderItem } from './OrderItem.js'
import { R, F, DB } from '../../runtime/index.js'

export class BoutiqueHistory {
  static fqcn = "App\\Support\\BoutiqueHistory"

  static async archived($businessId: any): Promise<any> {
let $all: any, $archived: any, $names: any, $activeNames: any; $businessId = R.int($businessId); 
$all = (await R.call(Boutique.query().where("business_id", $businessId), "get", [R.l("id", "name", "name_en", "active")]));
$archived = R.call($all, "where", ["active", false]);
$names = (($rows: any): any => R.call(R.call($rows, "flatMap", [(($b: any): any => R.l(R.prop($b, "name"), R.prop($b, "name_en")))]), "filter", [(($n: any): any => (F.is_string($n) && ($n !== "")))]));
$activeNames = R.call($names(R.call($all, "where", ["active", true])), "all", []);
return R.m(["ids", R.call(R.call(R.call(R.call((await R.call($archived, "pluck", ["id"])), "map", [(($id: any): any => R.int($id))]), "sort", []), "values", []), "all", [])], ["names", R.call(R.call(R.call(R.call(R.call($names($archived), "reject", [(($n: any): any => F.in_array($n, $activeNames, true))]), "unique", []), "sort", []), "values", []), "all", [])]);
  }

  static checks($businessId: any): any {
let $own: any; $businessId = R.int($businessId); 
$own = (($q: any): any => R.call($q, "where", ["business_id", $businessId]));
return R.m(["products", R.m(["column", "boutique_id"], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n صنفًا مربوطًا به", R.m(["n", $n])) })])], ["order_items", R.m(["column", "boutique_id"], ["scope", (($q: any): any => R.call($q, "whereIn", ["order_id", R.call(R.call(Order.query().where("business_id", $businessId), "where", ["is_held", false]), "select", ["id"])]))], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n بند بيع باسمه", R.m(["n", $n])) })])], ["boutique_settlements", R.m(["column", "boutique_id"], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n ورقة تسوية، مسدَّدةً أو لا", R.m(["n", $n])) })])], ["boutique_component_dues", R.m(["column", "boutique_id"], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n قيدًا لقطعه في باقاتٍ أو إضافات", R.m(["n", $n])) })])], ["boutique_credit_offsets", R.m(["column", "boutique_id"], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n مقاصّة رصيد على ورقة", R.m(["n", $n])) })])], ["boutique_returns", R.m(["column", "boutique_id"], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n مرتجعًا أو مطالبة", R.m(["n", $n])) })])], ["boutique_return_nettings", R.m(["column", "boutique_id"], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n قطعةً رُدّت قبل ورقتها لتُخصم منها", R.m(["n", $n])) })])], ["boutique_piece_checks", R.m(["column", "boutique_id"], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n قطعةً أُلغي طلبُها بعد خروجها", R.m(["n", $n])) })])], ["boutique_return_recoveries", R.m(["column", "boutique_id"], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n استلامًا عن مطالبة", R.m(["n", $n])) })])], ["boutique_invoice_lines", R.m(["column", "boutique_id"], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n بند مستحقّ في فواتير عملاء", R.m(["n", $n])) })])], ["boutique_invoice_returns", R.m(["column", "boutique_invoice_line_id"], ["by", (($q: any, $id: any): any => { $id = R.int($id); return R.call($q, "whereIn", ["boutique_invoice_line_id", R.call(R.call(DB.table("boutique_invoice_lines"), "where", ["boutique_id", $id]), "select", ["id"])]) })], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n مرتجع على بند في فاتورة عميل", R.m(["n", $n])) })])], ["boutique_sheet_holds", R.m(["column", "boutique_id"], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n مبلغًا معلّقًا من أوراقه", R.m(["n", $n])) })])], ["boutique_sheet_payments", R.m(["column", "boutique_settlement_id"], ["by", (($q: any, $id: any): any => { $id = R.int($id); return R.call($q, "whereIn", ["boutique_settlement_id", R.call(R.call(DB.table("boutique_settlements"), "where", ["boutique_id", $id]), "select", ["id"])]) })], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n سدادًا على أوراقه", R.m(["n", $n])) })])], ["boutique_price_agreements", R.m(["column", "boutique_id"], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n سعرًا متّفقًا عليه", R.m(["n", $n])) })])], ["boutique_price_agreement_endings", R.m(["column", "boutique_id"], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n إنهاءً لسعر متّفقٍ عليه", R.m(["n", $n])) })])], ["order_edits", R.m(["column", "boutique_id"], ["scope", $own], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n أثر تصحيح فاتورة بحصّته", R.m(["n", $n])) })])], ["journal_entries", R.m(["column", "sourceable_id"], ["scope", (($q: any): any => R.call($own($q), "where", ["sourceable_type", "App\\Models\\Boutique"]))], ["label", (($n: any): any => { $n = R.int($n); return F.__(":n قيدًا في الدفتر", R.m(["n", $n])) })])]);
  }

  static async reasons($boutique: any): Promise<any> {
let $businessId: any, $id: any, $why: any, $table: any, $check: any, $base: any, $n: any, $unsettled: any; 
$businessId = R.int(R.prop($boutique, "business_id"));
$id = R.int(R.prop($boutique, "id"));
$why = R.l();
L1: for (const [k1, v1] of R.each(BoutiqueHistory.checks($businessId))) {
$table = k1;
$check = v1;
$base = ((R.at($check, "by") != null) ? (await R.fn(R.at($check, "by"))(DB.table($table), $id)) : R.call(DB.table($table), "where", [R.at($check, "column"), $id]));
$n = (await R.call((await R.fn(R.at($check, "scope"))($base)), "count", []));
if ((R.cmp($n, 0) > 0)) {
$why = R.put($why, [R.NEXT], R.cp((await R.fn(R.at($check, "label"))($n))));
}
if ((($table === "order_items") && (R.cmp($n, 0) > 0))) {
$unsettled = (await R.call(R.call(R.call(OrderItem.query().where("boutique_id", $id), "whereNull", ["boutique_settlement_id"]), "whereIn", ["order_id", R.call(R.call(Order.query().where("business_id", $businessId), "sold", []), "select", ["id"])]), "count", []));
if ((R.cmp($unsettled, 0) > 0)) {
$why = R.put($why, [R.NEXT], R.cp(F.__("منها :n لم تحمله ورقة تسوية بعد", R.m(["n", $unsettled]))));
}
}
}
return $why;
  }

  static async refusal($boutique: any): Promise<any> {
let $why: any; 
$why = (await BoutiqueHistory.reasons($boutique));
return (R.same($why, R.l()) ? null : F.__("لا يُحذف «:name» لأنّ له سجلًّا ماليًّا أو تجاريًّا: :why. حذفُه يمحو أوراقه ويُضيّع ما له. أوقفه بدل الحذف: افتح «تعديل» وألغِ «نشط»، فيبقى سجلُّه كما هو.", R.m(["name", R.prop($boutique, "name")], ["why", F.implode(((R.call(F.app(), "getLocale", []) === "en") ? ", " : "، "), $why)])));
  }
}
R.register(BoutiqueHistory)
