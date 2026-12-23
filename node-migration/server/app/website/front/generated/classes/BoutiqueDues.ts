// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Money } from './Money.js'
import { Recipe } from './Recipe.js'
import { Product } from './Product.js'
import { Boutique } from './Boutique.js'
import { BoutiqueComponentDue } from './BoutiqueComponentDue.js'
import { SaleLines } from './SaleLines.js'
import { Vat } from './Vat.js'
import { AddonStock } from './AddonStock.js'
import { BoutiquePolicy } from './BoutiquePolicy.js'
import { R, F, DB, ValidationException } from '../../runtime/index.js'

export class BoutiqueDues {
  static fqcn = "App\\Support\\BoutiqueDues"

  static async active($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(R.call(R.call(DB.table("businesses"), "where", ["id", $businessId]), "where", ["boutiques_enabled", true]), "where", ["boutique_components_enabled", true]), "exists", []));
  }

  static async assertCovered($businessId: any, $lines: any, $subtotal: any, $discount: any): Promise<any> {
let $due: any, $left: any, $currency: any; $businessId = R.int($businessId); $subtotal = R.num($subtotal); $discount = R.num($discount); 
$due = BoutiqueDues.total($lines);
if ((R.cmp($due, 0) <= 0)) {
return null;
}
$left = F.round((R.num($subtotal) - R.num($discount)), 3);
if ((R.cmp(R.add($left, 0.0005), $due) >= 0)) {
return null;
}
$currency = (await Money.of($businessId));
R.raise(ValidationException.withMessages(R.m(["items", F.__("ما يبقى من الطلب بعد الخصم (:left) أقلّ ممّا يُستحقّ للبوتيكات عن أصنافها فيه (:due). خفّف الخصم أو راجع الأسعار.", R.m(["left", Money.format($left, $currency)], ["due", Money.format($due, $currency)]))])));
  }

  static async cards($businessId: any, $lines: any): Promise<any> {
let $ids: any, $l: any, $r: any; $businessId = R.int($businessId); 
$ids = R.l();
L1: for (const [, v1] of R.each($lines)) {
$l = v1;
if ((R.t((R.at($l, "has_recipe") ?? false)) && R.t(R.at($l, "product")))) {
L2: for (const [, v2] of R.each((await Recipe.forLine(R.at($l, "product"), (R.at($l, "variant") ?? null), R.at($l, "recipe"))))) {
$r = v2;
$ids = R.put($ids, [R.NEXT], R.int(R.prop($r, "component_product_id")));
}
}
}
return (R.t($ids) ? R.call(R.call((await R.call(R.call(Product.query().where("business_id", $businessId), "whereIn", ["id", F.array_unique(R.cp($ids))]), "pluck", ["cost", "id"])), "map", [(($c: any): any => R.num($c))]), "all", []) : R.l());
  }

  static async due($source: any, $p: any, $unitQuantity: any, $recipeItemId: any = null, $addonId: any = null, $pin: any = null): Promise<any> {
let $price: any, $boutiqueId: any, $boutiqueName: any; $source = R.s($source); $unitQuantity = R.num($unitQuantity); if ($recipeItemId != null) $recipeItemId = R.int($recipeItemId); if ($addonId != null) $addonId = R.int($addonId); 
$price = F.round(R.num((R.at($pin, "price") ?? R.prop($p, "price"))), 3);
$boutiqueId = R.int((R.at($pin, "boutique_id") ?? R.prop($p, "boutique_id")));
$boutiqueName = (R.same($boutiqueId, R.int(R.prop($p, "boutique_id"))) ? R.prop((await R.prop($p, "boutique")), "name") : (await R.call(Boutique.query().whereKey($boutiqueId), "value", ["name"])));
return R.m(["source", $source], ["recipe_item_id", $recipeItemId], ["addon_id", $addonId], ["product_id", R.int(R.prop($p, "id"))], ["product_name", R.s(R.prop($p, "name"))], ["boutique_id", $boutiqueId], ["boutique_name", $boutiqueName], ["unit_price", $price], ["unit_quantity", $unitQuantity], ["unit_amount", F.round((R.num($price) * R.num($unitQuantity)), 3)]);
  }

  static async forAddon($order: any, $item: any, $row: any, $addon: any): Promise<any> {
let $d: any; 
if (R.t(($d = (R.at($addon, "boutique_due") ?? null)))) {
(await BoutiqueDues.write($order, R.prop($item, "id"), R.prop($row, "id"), $d, R.int(R.prop($row, "quantity")), ("" + "a" + R.s(R.prop($row, "id")))));
}
  }

  static async forItem($order: any, $item: any, $line: any): Promise<any> {
let $d: any, $key: any; 
L3: for (const [, v3] of R.each((R.at($line, "boutique_dues") ?? R.l()))) {
$d = v3;
$key = (R.same(R.at($d, "source"), BoutiqueComponentDue.RECIPE) ? ("" + "i" + R.s(R.prop($item, "id")) + ":r" + R.s(R.at($d, "recipe_item_id"))) : ("" + "i" + R.s(R.prop($item, "id")) + ":s" + R.s(R.at($d, "addon_id"))));
(await BoutiqueDues.write($order, R.prop($item, "id"), null, $d, R.int(R.prop($item, "quantity")), $key));
}
  }

  static materialId($component: any): any {

return R.int((R.prop((R.at($component, "product") ?? null), "id") ?? (R.at($component, "product_id") ?? 0)));
  }

  static async owedFor($order: any): Promise<any> {

return F.round(R.num((await R.call(BoutiqueComponentDue.query().where("order_id", R.prop($order, "id")), "sum", ["amount"]))), 3);
  }

  static async owned($businessId: any, $lines: any, $pinnedIds: any = R.l()): Promise<any> {
let $ids: any, $l: any, $r: any, $a: any, $s: any, $c: any; $businessId = R.int($businessId); 
$ids = R.l();
L4: for (const [, v4] of R.each($lines)) {
$l = v4;
if ((R.t((R.at($l, "has_recipe") ?? false)) && R.t(R.at($l, "product")))) {
L5: for (const [, v5] of R.each((await Recipe.forLine(R.at($l, "product"), (R.at($l, "variant") ?? null), R.at($l, "recipe"))))) {
$r = v5;
$ids = R.put($ids, [R.NEXT], R.int(R.prop($r, "component_product_id")));
}
}
L6: for (const [, v6] of R.each((R.at($l, "addons") ?? R.l()))) {
$a = v6;
$ids = R.put($ids, [R.NEXT], R.int((R.at($a, "inventory_product_id") ?? 0)));
}
if (R.t(($s = (R.at($l, "standalone_addon") ?? null)))) {
$ids = R.put($ids, [R.NEXT], R.int(R.prop($s, "inventory_product_id")));
}
L7: for (const [, v7] of R.each((R.at($l, "components") ?? R.l()))) {
$c = v7;
$ids = R.put($ids, [R.NEXT], R.cp(BoutiqueDues.materialId($c)));
}
}
$ids = R.cp(F.array_values(F.array_unique(F.array_filter(R.cp($ids)))));
if (!R.t($ids)) {
return F.collect();
}
$pinnedIds = F.array_map("intval", $pinnedIds);
return R.call((await R.call(R.call(R.call(R.call(R.call(Product.query().where("business_id", $businessId), "whereIn", ["id", R.cp($ids)]), "where", [(($q: any): any => { let _t1c1: any, _t2c1: any; void _t1c1; return R.call(R.call($q, "whereNotNull", ["boutique_id"]), "orWhereIn", ["id", (R.t(_t2c1 = $pinnedIds) ? _t2c1 : R.l(0))]) })]), "with", ["boutique:id,name"]), "withCount", ["variants"]), "get", [])), "keyBy", ["id"]);
  }

  static pinned($lines: any): any {
let $out: any, $take: any, $l: any, $d: any, $a: any; 
$out = R.l();
$take = (($d: any): any => { $out = R.put($out, [R.int(R.at($d, "product_id"))], R.m(["price", R.num(R.at($d, "unit_price"))], ["boutique_id", R.int(R.at($d, "boutique_id"))])); });
L8: for (const [, v8] of R.each($lines)) {
$l = v8;
L9: for (const [, v9] of R.each((R.at($l, "boutique_dues") ?? R.l()))) {
$d = v9;
$take($d);
}
L10: for (const [, v10] of R.each((R.at($l, "addons") ?? R.l()))) {
$a = v10;
if (R.t(($d = (R.at($a, "boutique_due") ?? null)))) {
$take($d);
}
}
}
return $out;
  }

  static async price($businessId: any, $lines: any, $channel: any = null, $pinned: any = null): Promise<any> {
let $owned: any, $settling: any, $taxed: any, $cards: any, $errors: any, $idx: any, $l: any, $parent: any, $c: any, $p: any, $dues: any, $shop: any, $r: any, $why: any, $standalone: any, $each: any, $due: any, $k: any, $a: any; $businessId = R.int($businessId); $lines = R.cp($lines); if ($channel != null) $channel = R.s($channel); 
if ((!R.t($lines) || !R.t((await BoutiqueDues.active($businessId))))) {
return $lines;
}
$pinned = (R.same($channel, SaleLines.SETTLING) ? ($pinned ?? R.l()) : R.l());
$owned = (await BoutiqueDues.owned($businessId, R.cp($lines), F.array_keys($pinned)));
if (R.t(R.call($owned, "isEmpty", []))) {
return $lines;
}
$settling = R.same($channel, SaleLines.SETTLING);
$taxed = (await Vat.enabled($businessId));
$cards = (await BoutiqueDues.cards($businessId, R.cp($lines)));
$errors = R.l();
L11: for (const [k11, v11] of R.each($lines)) {
$idx = k11;
$l = v11;
$parent = (R.at($l, "product") ?? null);
L12: for (const [, v12] of R.each((R.at($l, "components") ?? R.l()))) {
$c = v12;
$p = (await R.call($owned, "get", [BoutiqueDues.materialId($c)]));
if ((R.t($p) && !R.t($settling))) {
$errors = R.put($errors, [("" + "items." + R.s($idx))], R.cp(F.__("«:name» صنفُ بوتيك، ولا يدخل طلبًا مخصَّصًا بعد.", R.m(["name", R.prop($p, "name")]))));
}
}
if (R.t((R.at($l, "has_recipe") ?? false))) {
$dues = R.l();
$shop = 0;
L13: for (const [, v13] of R.each((await Recipe.forLine($parent, (R.at($l, "variant") ?? null), R.at($l, "recipe"))))) {
$r = v13;
$p = (await R.call($owned, "get", [R.int(R.prop($r, "component_product_id"))]));
if (!R.t($p)) {
$shop = R.add($shop, (R.num(R.call($r, "effectiveQuantity", [])) * R.num((R.at($cards, R.int(R.prop($r, "component_product_id"))) ?? 0))));
continue L13;
}
$why = BoutiqueDues.refusal($p, R.num(R.prop($r, "quantity")), R.num(R.prop($r, "wastage_percent")), $parent, $taxed);
if ((($why != null) && !R.t($settling))) {
$errors = R.put($errors, [("" + "items." + R.s($idx))], R.cp($why));
continue L13;
}
$dues = R.put($dues, [R.NEXT], R.cp((await BoutiqueDues.due(BoutiqueComponentDue.RECIPE, $p, R.num(R.prop($r, "quantity")), R.int(R.prop($r, "id")), undefined, (R.at($pinned, R.prop($p, "id")) ?? null)))));
}
if (R.t($dues)) {
$lines = R.put($lines, [$idx, "boutique_dues"], R.cp($dues));
$lines = R.put($lines, [$idx, "cost"], R.cp(F.round(R.add(F.round(R.cp($shop), 3), F.array_sum(F.array_column(R.cp($dues), "unit_amount"))), 3)));
}
}
$standalone = (R.at($l, "standalone_addon") ?? null);
if ((R.t($standalone) && R.t(($p = (await R.call($owned, "get", [R.int(R.prop($standalone, "inventory_product_id"))])))))) {
$each = AddonStock.each($standalone);
$why = BoutiqueDues.refusal($p, $each, 0, null, $taxed);
if ((($why != null) && !R.t($settling))) {
$errors = R.put($errors, [("" + "items." + R.s($idx))], R.cp($why));
} else {
$due = (await BoutiqueDues.due(BoutiqueComponentDue.ADDON, $p, $each, undefined, R.int(R.prop($standalone, "id")), (R.at($pinned, R.prop($p, "id")) ?? null)));
$lines = R.put($lines, [$idx, "boutique_dues"], R.l($due));
$lines = R.put($lines, [$idx, "cost"], R.cp(R.at($due, "unit_amount")));
}
}
L14: for (const [k14, v14] of R.each((R.at($l, "addons") ?? R.l()))) {
$k = k14;
$a = v14;
$p = (await R.call($owned, "get", [R.int((R.at($a, "inventory_product_id") ?? 0))]));
if (!R.t($p)) {
continue L14;
}
$each = R.num((R.at($a, "each") ?? 0));
$why = BoutiqueDues.refusal($p, $each, 0, $parent, $taxed);
if ((($why != null) && !R.t($settling))) {
$errors = R.put($errors, [("" + "items." + R.s($idx) + ".addons")], R.cp($why));
continue L14;
}
$due = (await BoutiqueDues.due(BoutiqueComponentDue.ADDON, $p, $each, undefined, R.int(R.prop(R.at($a, "addon"), "id")), (R.at($pinned, R.prop($p, "id")) ?? null)));
$lines = R.put($lines, [$idx, "addons", $k, "boutique_due"], R.cp($due));
$lines = R.put($lines, [$idx, "addons", $k, "cost"], R.cp(R.at($due, "unit_amount")));
}
}
if (R.t($errors)) {
R.raise(ValidationException.withMessages(R.cp($errors)));
}
return $lines;
  }

  static refusal($p: any, $unitQuantity: any, $wastage: any, $parent: any, $taxed: any): any {
$unitQuantity = R.num($unitQuantity); $wastage = R.num($wastage); $taxed = R.t($taxed); 
return ((R.t($taxed)) ? F.__("«:name» صنفُ بوتيك، ومستحقُّ البوتيك لا يُحسب بعد في متجرٍ يحتسب الضريبة.", R.m(["name", R.prop($p, "name")])) : ((R.prop($parent, "boutique_id") != null)) ? F.__("«:parent» صنفُ بوتيك، فلا يحمل صنفَ بوتيكٍ آخر («:name»).", R.m(["parent", R.prop($parent, "name")], ["name", R.prop($p, "name")])) : ((R.int(R.prop($p, "variants_count")) > 0)) ? F.__("«:name» صنفُ بوتيكٍ له مقاسات — لا يدخل باقةً ولا إضافةً حتى يُحفظ سعرُ مقاسه.", R.m(["name", R.prop($p, "name")])) : ((R.cmp($wastage, 0) > 0)) ? F.__("«:name» صنفُ بوتيك بنسبة فاقد — اجعل فاقدَه صفرًا في الوصفة.", R.m(["name", R.prop($p, "name")])) : (((R.cmp($unitQuantity, 0) <= 0) || (F.abs((R.num($unitQuantity) - F.round($unitQuantity))) > 0.0001))) ? F.__("«:name» صنفُ بوتيك بكمّيّةٍ كسريّة — يُؤخذ قطعًا كاملة.", R.m(["name", R.prop($p, "name")])) : ((R.num(R.prop($p, "price")) <= 0)) ? F.__("«:name» صنفُ بوتيك بلا سعر — لا يُعرف مستحقُّه.", R.m(["name", R.prop($p, "name")])) : null);
  }

  static total($lines: any): any {
let $sum: any, $l: any, $d: any, $a: any; 
$sum = 0;
L15: for (const [, v15] of R.each($lines)) {
$l = v15;
L16: for (const [, v16] of R.each((R.at($l, "boutique_dues") ?? R.l()))) {
$d = v16;
$sum = R.add($sum, (R.num(R.at($d, "unit_amount")) * R.int(R.at($l, "qty"))));
}
L17: for (const [, v17] of R.each((R.at($l, "addons") ?? R.l()))) {
$a = v17;
if (R.t(($d = (R.at($a, "boutique_due") ?? null)))) {
$sum = R.add($sum, (R.num(R.at($d, "unit_amount")) * R.int(R.at($a, "qty"))));
}
}
}
return F.round(R.cp($sum), 3);
  }

  static async write($order: any, $itemId: any, $addonRowId: any, $d: any, $times: any, $key: any): Promise<any> {
$itemId = R.int($itemId); if ($addonRowId != null) $addonRowId = R.int($addonRowId); $times = R.int($times); $key = R.s($key); 
if (R.t((await R.call(BoutiqueComponentDue.query().where("live_key", $key), "exists", [])))) {
return null;
}
(await BoutiqueComponentDue.query().create(R.m(["business_id", R.prop($order, "business_id")], ["order_id", R.prop($order, "id")], ["order_item_id", $itemId], ["order_item_addon_id", $addonRowId], ["boutique_id", R.at($d, "boutique_id")], ["boutique_name", R.at($d, "boutique_name")], ["source", R.at($d, "source")], ["recipe_item_id", (R.at($d, "recipe_item_id") ?? null)], ["addon_id", (R.at($d, "addon_id") ?? null)], ["product_id", R.at($d, "product_id")], ["product_name", R.at($d, "product_name")], ["unit_price", R.at($d, "unit_price")], ["unit_quantity", R.at($d, "unit_quantity")], ["quantity", F.round((R.num(R.at($d, "unit_quantity")) * R.num($times)), 3)], ["amount", F.round((R.num(R.at($d, "unit_amount")) * R.num($times)), 3)], ["kind", BoutiqueComponentDue.DUE], ["live_key", $key], ["waits", (R.at($d, "waits") ?? (await BoutiquePolicy.on(R.int(R.prop($order, "business_id")))))], ["user_id", R.call(F.auth(), "id", [])], ["occurred_at", (R.prop($order, "ordered_at") ?? F.now())], ["period_at", (R.prop($order, "ordered_at") ?? F.now())])));
  }
}
R.register(BoutiqueDues)
