// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Product } from './Product.js'
import { OrderItemComponent } from './OrderItemComponent.js'
import { Setting } from './Setting.js'
import { Business } from './Business.js'
import { PricingPolicy } from './PricingPolicy.js'
import { Catalog } from './Catalog.js'
import { Entitlements } from './Entitlements.js'
import { CustomOrderField } from './CustomOrderField.js'
import { CustomOrderTemplate } from './CustomOrderTemplate.js'
import { Demo } from './Demo.js'
import { R, F, ValidationException } from '../../runtime/index.js'

export class CustomArrangement {
  static fqcn = "App\\Support\\CustomArrangement"
  static get SNAPSHOT_VERSION(): any { return R.once(this, 'SNAPSHOT_VERSION', () => 2) }
  static get MODE_VALUE(): any { return R.once(this, 'MODE_VALUE', () => "value") }
  static get ENABLED_KEY(): any { return R.once(this, 'ENABLED_KEY', () => "custom_orders_enabled") }
  static get LEGACY_FIELDS(): any { return R.once(this, 'LEGACY_FIELDS', () => R.m(["colors", R.l("ألوان الورد", "Flower Colors", false)], ["packaging_label", R.l("لون التغليف", "Packaging Color", false)], ["florist_notes", R.l("ملاحظات المنسق", "Florist Notes", true)])) }
  static get MODES(): any { return R.once(this, 'MODES', () => R.l(CustomArrangement.MODE_VALUE, CustomArrangement.MODE_BUDGET)) }
  static get MODE_BUDGET(): any { return R.once(this, 'MODE_BUDGET', () => "budget") }

  static async components($businessId: any, $rows: any, $field: any = "custom.components", $template: any = null): Promise<any> {
let $ids: any, $products: any, $out: any, $errors: any, $idx: any, $row: any, $product: any, $qty: any, $unit: any, $kind: any; $businessId = R.int($businessId); $field = R.s($field); 
if (!R.t($rows)) {
return R.l();
}
$ids = R.call(R.call(R.call(R.call((await R.call(F.collect($rows), "pluck", ["product_id"])), "filter", []), "map", [(($i: any): any => R.int($i))]), "unique", []), "all", []);
$products = R.call((await R.call(R.call(Product.query().where("business_id", $businessId), "whereIn", ["id", $ids]), "get", [])), "keyBy", ["id"]);
$out = R.l();
$errors = R.l();
L1: for (const [k1, v1] of R.each($rows)) {
$idx = k1;
$row = v1;
$product = (await R.call($products, "get", [R.int((R.at($row, "product_id") ?? 0))]));
if (!R.t($product)) {
$errors = R.put($errors, [("" + R.s($field) + "." + R.s($idx) + ".product_id")], R.cp(F.__("صنف غير موجود في هذا المتجر.")));
continue L1;
}
if (!R.t(R.prop($product, "active"))) {
$errors = R.put($errors, [("" + R.s($field) + "." + R.s($idx) + ".product_id")], R.cp(F.__("«:name» موقوف عن البيع.", R.m(["name", R.prop($product, "name")]))));
continue L1;
}
$qty = F.round(R.num(R.at($row, "quantity")), 3);
$unit = F.round(R.num(R.prop($product, "cost")), 3);
$kind = (F.in_array((R.at($row, "kind") ?? null), OrderItemComponent.KINDS, true) ? R.at($row, "kind") : null);
$out = R.put($out, [R.NEXT], R.m(["product", $product], ["name", R.prop($product, "name")], ["sku", R.prop($product, "sku")], ["kind", $kind], ["quantity", $qty], ["unit_cost", $unit], ["total_cost", F.round((R.num($unit) * R.num($qty)), 3)], ["restockable", ((F.array_key_exists("restockable", $row) && (R.at($row, "restockable") != null)) ? F.filter_var(R.at($row, "restockable"), 258) : (($kind != null) ? R.same($kind, OrderItemComponent.PACKAGING) : R.t(R.prop($template, "components_restockable_default"))))]));
}
if (R.t($errors)) {
R.raise(ValidationException.withMessages(R.cp($errors)));
}
return $out;
  }

  static consumption($components: any, $units: any): any {
let $out: any, $c: any, $pid: any, $qty: any; $units = R.int($units); 
if ((R.cmp($units, 1) < 0)) {
return R.l();
}
$out = R.l();
L2: for (const [, v2] of R.each($components)) {
$c = v2;
$pid = R.int((R.prop(R.at($c, "product"), "id") ?? (R.at($c, "product_id") ?? 0)));
$qty = R.num((R.at($c, "quantity") ?? 0));
if (((R.cmp($pid, 0) > 0) && (R.cmp($qty, 0) > 0))) {
$out = R.put($out, [$pid], R.cp(R.add((R.at($out, $pid) ?? 0), (R.num($qty) * R.num($units)))));
}
}
return $out;
  }

  static async enabled($businessId: any): Promise<any> {
let $on: any, $business: any; $businessId = R.int($businessId); 
$on = (R.s(((await R.call(R.call(Setting.query().where("business_id", $businessId), "where", ["key", CustomArrangement.ENABLED_KEY]), "value", ["value"])) ?? "1")) !== "0");
if (((R.t($on) && R.t(($business = (await Business.query().find($businessId))))) && R.t(PricingPolicy.isAddons($business)))) {
return (await Entitlements.has($business, Catalog.GIFT_ORDERS));
}
return $on;
  }

  static async fieldValues($template: any, $rows: any, $field: any = "custom.fields"): Promise<any> {
let $fields: any, $sent: any, $idx: any, $row: any, $out: any, $errors: any, $id: any, $f: any, $at: any, $raw: any, $key: any, $values: any, $one: any; $field = R.s($field); 
$fields = R.call((await R.call(R.call(R.call($template, "fields", []), "with", ["options"]), "get", [])), "keyBy", ["id"]);
$sent = R.l();
L3: for (const [k3, v3] of R.each($rows)) {
$idx = k3;
$row = v3;
$sent = R.put($sent, [R.int((R.at($row, "field_id") ?? 0))], R.m(["idx", $idx], ["row", $row]));
}
$out = R.l();
$errors = R.l();
L4: for (const [k4, v4] of R.each($fields)) {
$id = k4;
$f = v4;
$at = (R.at(R.at($sent, $id), "idx") ?? null);
$raw = (R.at(R.at(R.at($sent, $id), "row"), "value") ?? null);
$key = ((("" + R.s($field) + ".") + R.s(($at ?? 0))) + ".value");
$values = (await CustomArrangement.readField($f, $raw, $key, R.cp($errors)));
if (!R.t($values)) {
if (((R.t(R.prop($f, "required")) && R.t(R.prop($f, "active"))) && !(R.at($errors, $key) != null))) {
$errors = R.put($errors, [$key], R.cp(F.__("«:name» مطلوب.", R.m(["name", R.call($f, "display", [])]))));
}
continue L4;
}
$out = R.put($out, [R.NEXT], R.m(["id", R.int(R.prop($f, "id"))], ["label", R.s(R.prop($f, "label"))], ["label_en", R.prop($f, "label_en")], ["type", R.s(R.prop($f, "type"))], ["internal", R.t(R.prop($f, "internal"))], ["values", $values]));
}
L5: for (const [k5, v5] of R.each($sent)) {
$id = k5;
$one = v5;
if (((R.cmp($id, 0) > 0) && !R.t(R.call($fields, "has", [$id])))) {
$errors = R.put($errors, [("" + R.s($field) + "." + R.s(R.at($one, "idx")) + ".field_id")], R.cp(F.__("حقل غير متاح في هذا القالب.")));
}
}
if (R.t($errors)) {
R.raise(ValidationException.withMessages(R.cp($errors)));
}
return $out;
  }

  static legacyAsFields($data: any): any {
let $out: any, $key: any, $ar: any, $en: any, $internal: any, $raw: any, $values: any; 
$out = R.l();
L6: for (const [k6, v6] of R.each(CustomArrangement.LEGACY_FIELDS)) {
$key = k6;
$ar = R.at(v6, 0); $en = R.at(v6, 1); $internal = R.at(v6, 2);
$raw = (R.at($data, $key) ?? null);
$values = (F.is_array($raw) ? F.array_values(F.array_filter(F.array_map((($v: any): any => R.m(["label", F.trim(R.s($v))], ["label_en", null])), $raw), (($v: any): any => (R.at($v, "label") !== "")))) : (F.filled($raw) ? R.l(R.m(["label", F.trim(R.s($raw))], ["label_en", null])) : R.l()));
if (!R.t($values)) {
continue L6;
}
$out = R.put($out, [R.NEXT], R.m(["label", $ar], ["label_en", $en], ["type", (F.is_array($raw) ? CustomOrderField.MULTI_SELECT : CustomOrderField.SHORT_TEXT)], ["internal", $internal], ["values", $values]));
}
return $out;
  }

  static materialCost($components: any): any {

return F.round(F.array_sum(F.array_column($components, "total_cost")), 3);
  }

  static paperLines($details: any): any {
let $out: any, $f: any, $values: any; 
$out = R.l();
L7: for (const [, v7] of R.each(R.at(CustomArrangement.view($details), "fields"))) {
$f = v7;
$values = F.array_values(F.array_filter(R.at($f, "values"), (($v: any): any => (F.trim(R.s($v)) !== ""))));
if ((R.t(R.at($f, "internal")) || R.same($values, R.l()))) {
continue L7;
}
$out = R.put($out, [R.NEXT], R.m(["label", R.s(R.at($f, "label"))], ["value", F.implode(" · ", $values)]));
}
return $out;
  }

  static async readField($f: any, $raw: any, $key: any, $errors: any): Promise<any> {
let $wanted: any, $options: any, $picked: any, $oid: any, $o: any, $text: any, $max: any; $key = R.s($key); 
if ((!R.t(R.call($f, "takesOptions", [])) && (F.is_array($raw) || R.t(F.is_object($raw))))) {
return R.l();
}
if (R.t(R.call($f, "takesOptions", []))) {
$wanted = F.array_filter(F.array_map("intval", R.arr($raw)));
if (!R.t($wanted)) {
return R.l();
}
if ((R.same(R.prop($f, "type"), CustomOrderField.SELECT) && (F.count($wanted) > 1))) {
$errors = R.put($errors, [$key], R.cp(F.__("«:name» يقبل خيارًا واحدًا.", R.m(["name", R.call($f, "display", [])]))));
return R.l();
}
$options = R.call((await R.prop($f, "options")), "keyBy", ["id"]);
$picked = R.l();
L8: for (const [, v8] of R.each($wanted)) {
$oid = v8;
$o = (await R.call($options, "get", [$oid]));
if (!R.t($o)) {
$errors = R.put($errors, [$key], R.cp(F.__("خيار غير متاح في «:name».", R.m(["name", R.call($f, "display", [])]))));
return R.l();
}
$picked = R.put($picked, [R.NEXT], R.m(["label", R.s(R.prop($o, "label"))], ["label_en", R.prop($o, "label_en")], ["option_id", R.int(R.prop($o, "id"))]));
}
return $picked;
}
if (R.same(R.prop($f, "type"), CustomOrderField.CHECKBOX)) {
return (R.t(F.filter_var($raw, 258)) ? R.l(R.m(["label", F.__("نعم")], ["label_en", null])) : R.l());
}
if (R.same(R.prop($f, "type"), CustomOrderField.NUMBER)) {
if (((($raw == null) || ($raw === "")) || !F.is_numeric($raw))) {
if ((($raw != null) && ($raw !== ""))) {
$errors = R.put($errors, [$key], R.cp(F.__("«:name» رقم.", R.m(["name", R.call($f, "display", [])]))));
}
return R.l();
}
return R.l(R.m(["label", F.rtrim(F.rtrim(F.number_format(R.num($raw), 3, ".", ""), "0"), ".")], ["label_en", null]));
}
$text = F.trim(R.s(($raw ?? "")));
if (($text === "")) {
return R.l();
}
$max = (R.same(R.prop($f, "type"), CustomOrderField.LONG_TEXT) ? CustomOrderField.LONG_MAX : CustomOrderField.SHORT_MAX);
if ((R.cmp(F.mb_strlen($text), $max) > 0)) {
$errors = R.put($errors, [$key], R.cp(F.__("«:name» أطول من :max حرفًا.", R.m(["name", R.call($f, "display", [])], ["max", $max]))));
return R.l();
}
return R.l(R.m(["label", $text], ["label_en", null]));
  }

  static async template($businessId: any, $id: any, $field: any = "custom.template_id"): Promise<any> {
let $template: any; $businessId = R.int($businessId); $field = R.s($field); 
$template = ((R.int($id) > 0) ? (await R.call(CustomOrderTemplate.sellable($businessId), "find", [R.int($id)])) : (await CustomOrderTemplate.ensureDefault($businessId)));
if (!R.t($template)) {
R.raise(ValidationException.withMessages(R.m([$field, F.__("قالب الطلب المخصص غير متاح.")])));
}
return $template;
  }

  static view($details: any): any {
let $legacy: any, $fields: any; 
$details ??= R.l();
$legacy = (R.cmp(R.int((R.at($details, "v") ?? 1)), CustomArrangement.SNAPSHOT_VERSION) < 0);
$fields = (R.t($legacy) ? CustomArrangement.legacyAsFields($details) : (R.at($details, "fields") ?? R.l()));
return R.m(["template", ((R.at($details, "template") != null) ? Demo.ln((R.at(R.at($details, "template"), "name") ?? null), (R.at(R.at($details, "template"), "name_en") ?? null)) : null)], ["base_label", ((R.at($details, "base_label") != null) ? Demo.ln((R.at(R.at($details, "base_label"), "label") ?? null), (R.at(R.at($details, "base_label"), "label_en") ?? null)) : null)], ["base_value", ((R.at($details, "base_value") != null) ? R.num(R.at($details, "base_value")) : ((R.at($details, "flower_value") != null) ? R.num(R.at($details, "flower_value")) : null))], ["fields", F.array_map((($f: any): any => R.m(["label", Demo.ln((R.at($f, "label") ?? null), (R.at($f, "label_en") ?? null))], ["internal", R.t((R.at($f, "internal") ?? false))], ["values", F.array_map((($v: any): any => Demo.ln((R.at($v, "label") ?? null), (R.at($v, "label_en") ?? null))), (R.at($f, "values") ?? R.l()))])), F.array_values($fields))]);
  }
}
R.register(CustomArrangement)
