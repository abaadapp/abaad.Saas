// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PosPeripheral } from './PosPeripheral.js'
import { PosDevice } from './PosDevice.js'
import { PrinterAddress } from './PrinterAddress.js'
import { R, F, DB, Carbon } from '../../runtime/index.js'

export class TillHealth {
  static fqcn = "App\\Support\\TillHealth"
  static get CONFIRMED(): any { return R.once(this, 'CONFIRMED', () => "confirmed") }
  static get PRINTER_ON_REVOKED_TILL(): any { return R.once(this, 'PRINTER_ON_REVOKED_TILL', () => "printer_on_revoked_till") }
  static get STALE_TILL_HOLDS_PRINTER(): any { return R.once(this, 'STALE_TILL_HOLDS_PRINTER', () => "stale_till_holds_printer") }
  static get AMBIGUOUS_RECEIPT(): any { return R.once(this, 'AMBIGUOUS_RECEIPT', () => "ambiguous_receipt") }
  static get SAME_NAME_PRINTER(): any { return R.once(this, 'SAME_NAME_PRINTER', () => "same_name_printer") }
  static get RECEIPT_DISABLED(): any { return R.once(this, 'RECEIPT_DISABLED', () => "receipt_disabled") }
  static get INVALID_ADDRESS(): any { return R.once(this, 'INVALID_ADDRESS', () => "invalid_address") }
  static get DUPLICATE_PRINTER(): any { return R.once(this, 'DUPLICATE_PRINTER', () => "duplicate_printer") }
  static get AUTO_PRINT_ELSEWHERE(): any { return R.once(this, 'AUTO_PRINT_ELSEWHERE', () => "auto_print_elsewhere") }
  static get LEVELS(): any { return R.once(this, 'LEVELS', () => R.m([TillHealth.RECEIPT_DISABLED, TillHealth.CONFIRMED], [TillHealth.INVALID_ADDRESS, TillHealth.CONFIRMED], [TillHealth.DUPLICATE_PRINTER, TillHealth.CONFIRMED], [TillHealth.AUTO_PRINT_ELSEWHERE, TillHealth.CONFIRMED], [TillHealth.AMBIGUOUS_RECEIPT, TillHealth.SUSPECTED], [TillHealth.SAME_NAME_PRINTER, TillHealth.SUSPECTED], [TillHealth.PRINTER_ON_REVOKED_TILL, TillHealth.SUSPECTED], [TillHealth.STALE_TILL_HOLDS_PRINTER, TillHealth.SUSPECTED])) }
  static get SUSPECTED(): any { return R.once(this, 'SUSPECTED', () => "suspected") }
  static get DEFAULT_PORT(): any { return R.once(this, 'DEFAULT_PORT', () => 9100) }

  static async assess($devices: any, $peripherals: any): Promise<any> {
let $byDevice: any, $printersOf: any, $activeOf: any, $found: any, $note: any, $id: any, $d: any, $all: any, $active: any, $named: any, $receipt: any, $p: any, $code: any; 
$devices = R.call((await R.call(F.collect($devices), "map", [(async ($d: any) => (await TillHealth.row($d)))])), "keyBy", ["id"]);
$byDevice = R.call((await R.call(F.collect($peripherals), "map", [(async ($p: any) => (await TillHealth.row($p)))])), "groupBy", ["pos_device_id"]);
$printersOf = (async ($id: any) => { $id = R.int($id); return R.call(R.call(R.call(((await R.call($byDevice, "get", [$id])) ?? F.collect()), "filter", [(($p: any): any => R.same(R.at($p, "type"), PosPeripheral.PRINTER))]), "sortBy", ["id"]), "values", []) });
$activeOf = (async ($id: any) => { $id = R.int($id); return R.call(R.call((await $printersOf($id)), "filter", [(($p: any): any => R.t(R.at($p, "active")))]), "values", []) });
$found = R.l();
$note = (($device: any, $code: any, $peripheral: any = null, $other: any = null): any => { $device = R.int($device); $code = R.s($code); if ($peripheral != null) $peripheral = R.int($peripheral); if ($other != null) $other = R.int($other); $found = R.put($found, [$device, R.NEXT], R.m(["code", $code], ["level", R.at(TillHealth.LEVELS, $code)], ["peripheral", $peripheral], ["other", $other])); });
L1: for (const [k1, v1] of R.each($devices)) {
$id = k1;
$d = v1;
if (!R.same(R.at($d, "status"), PosDevice.ACTIVE)) {
continue L1;
}
$all = (await $printersOf($id));
$active = (await $activeOf($id));
$named = (await R.call($all, "first", [(($p: any): any => R.t(R.at($p, "is_receipt_printer")))]));
if ((R.t($named) && !R.t(R.at($named, "active")))) {
$note($id, TillHealth.RECEIPT_DISABLED, R.at($named, "id"));
}
if (((R.cmp((await R.call($active, "count", [])), 1) > 0) && !R.t(R.call($active, "contains", [(($p: any): any => R.t(R.at($p, "is_receipt_printer")))])))) {
$note($id, TillHealth.AMBIGUOUS_RECEIPT);
}
$receipt = ((await R.call($active, "first", [(($p: any): any => R.t(R.at($p, "is_receipt_printer")))])) ?? (await R.call($active, "first", [])));
L2: for (const [, v2] of R.each($active)) {
$p = v2;
if (((R.at($p, "connection") === "network") && !R.t(PrinterAddress.allows(R.s(R.at($p, "address")))))) {
$note($id, TillHealth.INVALID_ADDRESS, R.at($p, "id"));
}
if (((R.t(R.at($p, "auto_print")) && R.t($receipt)) && !R.same(R.at($p, "id"), R.at($receipt, "id")))) {
$note($id, TillHealth.AUTO_PRINT_ELSEWHERE, R.at($p, "id"));
}
}
L3: for (const [, v3] of R.each(TillHealth.duplicates($active))) {
$p = R.at(v3, 0); $code = R.at(v3, 1);
$note($id, $code, R.at($p, "id"));
}
if (R.t(R.call($active, "isEmpty", []))) {
(await TillHealth.holder($d, $devices, $activeOf, $note));
}
}
return $found;
  }

  static async bellItems($businessId: any): Promise<any> {
let $names: any, $items: any, $device: any, $issues: any, $first: any; $businessId = R.int($businessId); 
$names = (await R.call(R.call(DB.table("pos_devices"), "where", ["business_id", $businessId]), "pluck", ["name", "id"]));
$items = R.l();
L4: for (const [k4, v4] of R.each((await TillHealth.forBusiness($businessId)))) {
$device = k4;
$issues = v4;
$first = R.call(F.collect($issues), "firstWhere", ["level", TillHealth.CONFIRMED]);
if (($first == null)) {
continue L4;
}
$items = R.put($items, [("till-printer-" + R.s($device))], R.m(["text", F.__("صندوق «:till»: :what", R.m(["till", (R.at($names, $device) ?? "—")], ["what", TillHealth.message(R.at($first, "code"))]))], ["time", F.__("تنبيه طباعة")], ["icon", "printer"], ["color", "warning"], ["url", F.route("admin.devices.index")]));
}
return $items;
  }

  static duplicates($active: any): any {
let $seen: any, $dupes: any, $p: any, $name: any, _t1: any, $net: any; 
$seen = R.l();
$dupes = R.l();
L5: for (const [, v5] of R.each($active)) {
$p = v5;
$name = ((("name:" + R.s(R.at($p, "connection"))) + ":") + R.s(F.mb_strtolower(F.trim(R.s(R.at($p, "name"))))));
$net = (((R.at($p, "connection") === "network") && (F.trim(R.s(R.at($p, "address"))) !== "")) ? ((("net:" + R.s(F.mb_strtolower(F.trim(R.s(R.at($p, "address")))))) + ":") + R.s((R.t(_t1 = R.int(R.at($p, "port"))) ? _t1 : TillHealth.DEFAULT_PORT))) : null);
if ((($net != null) && (R.at($seen, $net) != null))) {
$dupes = R.put($dupes, [R.NEXT], R.l($p, TillHealth.DUPLICATE_PRINTER));
} else if ((R.at($seen, $name) != null)) {
$dupes = R.put($dupes, [R.NEXT], R.l($p, TillHealth.SAME_NAME_PRINTER));
}
$seen = R.put($seen, [$name], true);
if (($net != null)) {
$seen = R.put($seen, [$net], true);
}
}
return $dupes;
  }

  static async forBusiness($businessId: any): Promise<any> {
let $devices: any, $peripherals: any; $businessId = R.int($businessId); 
$devices = (await R.call(R.call(DB.table("pos_devices"), "where", ["business_id", $businessId]), "get", [R.l("id", "business_id", "branch_id", "name", "status", "activated_at", "last_seen_at")]));
$peripherals = (await R.call(R.call(R.call(DB.table("pos_peripherals"), "where", ["business_id", $businessId]), "whereIn", ["pos_device_id", (await R.call($devices, "pluck", ["id"]))]), "get", [R.l("id", "pos_device_id", "name", "type", "connection", "address", "port", "active", "auto_print", "is_receipt_printer")]));
return (await TillHealth.assess($devices, $peripherals));
  }

  static async holder($d: any, $devices: any, $activeOf: any, $note: any): Promise<any> {
let $since: any, $otherId: any, $o: any, $seen: any; 
$since = (R.t(R.at($d, "activated_at")) ? Carbon.parse(R.at($d, "activated_at")) : null);
L6: for (const [k6, v6] of R.each($devices)) {
$otherId = k6;
$o = v6;
if (((R.same($otherId, R.at($d, "id")) || !R.same(R.at($o, "business_id"), R.at($d, "business_id"))) || !R.same(R.at($o, "branch_id"), R.at($d, "branch_id")))) {
continue L6;
}
if (R.t(R.call((await R.fn($activeOf)($otherId)), "isEmpty", []))) {
continue L6;
}
if (!R.same(R.at($o, "status"), PosDevice.ACTIVE)) {
(await R.fn($note)(R.at($d, "id"), TillHealth.PRINTER_ON_REVOKED_TILL, null, $otherId));
return null;
}
$seen = (R.t(R.at($o, "last_seen_at")) ? Carbon.parse(R.at($o, "last_seen_at")) : null);
if (((R.t($since) && (R.cmp($otherId, R.at($d, "id")) < 0)) && (($seen == null) || R.t(R.call($seen, "lt", [$since]))))) {
(await R.fn($note)(R.at($d, "id"), TillHealth.STALE_TILL_HOLDS_PRINTER, null, $otherId));
return null;
}
}
  }

  static message($code: any): any {
let _t1: any; $code = R.s($code); 
return (_t1 = $code, (R.same(_t1, TillHealth.PRINTER_ON_REVOKED_TILL)) ? F.__("هذا الصندوق بلا طابعة، وفي الفرع نفسه صندوق ملغى عليه طابعة. إن كان هذا الجهاز بديله فأعد التفعيل واختر «يحلّ محلّ» ذلك الصندوق ليعود بطابعته، أو أضف طابعة هنا. وإن كان مقصودًا فلا شيء عليك.") : (R.same(_t1, TillHealth.STALE_TILL_HOLDS_PRINTER)) ? F.__("هذا الصندوق بلا طابعة، وصندوق أقدم في الفرع نفسه يحمل طابعة ولم يُستعمل منذ فُعّل هذا. إن كان هذا الجهاز بديله فأعد التفعيل واختر «يحلّ محلّ» ذلك الصندوق. وإن كانا صندوقين فلا شيء عليك.") : (R.same(_t1, TillHealth.AMBIGUOUS_RECEIPT)) ? F.__("على هذا الصندوق أكثر من طابعة مفعّلة ولم تُحدَّد طابعة الإيصال، فيُطبع الإيصال على أقدمها كما كان. حدّد طابعة الإيصال ليكون الاختيار صريحًا.") : (R.same(_t1, TillHealth.SAME_NAME_PRINTER)) ? F.__("طابعتان بالاسم والتوصيل نفسيهما على هذا الصندوق. إن كانتا الطابعة نفسها فاحذف المكرّرة أو عطّلها، وإن كانتا طابعتين فغيّر اسم إحداهما.") : (R.same(_t1, TillHealth.RECEIPT_DISABLED)) ? F.__("طابعة الإيصال المحدّدة معطّلة — فعّلها أو حدّد طابعة أخرى.") : (R.same(_t1, TillHealth.INVALID_ADDRESS)) ? F.__("عنوان طابعة الشبكة غير صالح، فلن يطبع عليها تطبيق أبعاد. صحّح العنوان (مثل 192.168.1.50) والمنفذ في حقله.") : (R.same(_t1, TillHealth.DUPLICATE_PRINTER)) ? F.__("طابعة مسجّلة مرّتين على هذا الصندوق — احذف المكرّرة أو عطّلها.") : (R.same(_t1, TillHealth.AUTO_PRINT_ELSEWHERE)) ? F.__("«طباعة تلقائية بعد البيع» على طابعة ليست طابعة الإيصال — لا أثر لها. شغّلها على طابعة الإيصال.") : $code);
  }

  static async row($r: any): Promise<any> {
let $a: any, $int: any, $bool: any; 
$a = R.cp((R.isA($r, "Illuminate\\Database\\Eloquent\\Model") ? R.call($r, "getAttributes", []) : R.arr($r)));
L7: for (const [, v7] of R.each(R.l("id", "business_id", "branch_id", "pos_device_id", "port"))) {
$int = v7;
if (((await F.array_key_exists($int, R.cp($a))) && (R.at($a, $int) != null))) {
$a = R.put($a, [$int], R.int(R.at($a, $int)));
}
}
L8: for (const [, v8] of R.each(R.l("active", "auto_print", "is_receipt_printer"))) {
$bool = v8;
if ((await F.array_key_exists($bool, R.cp($a)))) {
$a = R.put($a, [$bool], R.t(R.at($a, $bool)));
}
}
return R.add($a, R.m(["activated_at", null], ["last_seen_at", null], ["is_receipt_printer", false], ["auto_print", false]));
  }
}
R.register(TillHealth)
