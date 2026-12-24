// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ShopClock } from './ShopClock.js'
import { MarketingSettings } from './MarketingSettings.js'
import { CheckoutFields } from './CheckoutFields.js'
import { FlowerOrder } from './FlowerOrder.js'
import { R, F, CarbonImmutable, ValidationException } from '../../runtime/index.js'

export class DeliverySchedule {
  static fqcn = "App\\Support\\Store\\DeliverySchedule"
  static get TIME(): any { return R.once(this, 'TIME', () => "/^([01]\\d|2[0-3]):[0-5]\\d$/") }
  static get ON(): any { return R.once(this, 'ON', () => "store_delivery_schedule_on") }
  static get UNAVAILABLE_EN(): any { return R.once(this, 'UNAVAILABLE_EN', () => "store_delivery_unavailable_en") }
  static get UNAVAILABLE(): any { return R.once(this, 'UNAVAILABLE', () => "store_delivery_unavailable") }
  static get KEY(): any { return R.once(this, 'KEY', () => "store_delivery_schedule") }
  static get DAY_BEFORE(): any { return R.once(this, 'DAY_BEFORE', () => "before") }
  static get SAME_DAY(): any { return R.once(this, 'SAME_DAY', () => "same") }
  static get MAX_SLOTS(): any { return R.once(this, 'MAX_SLOTS', () => 8) }
  static get LABEL_MAX(): any { return R.once(this, 'LABEL_MAX', () => 40) }
  static get ID(): any { return R.once(this, 'ID', () => "/^[a-z0-9]{4,12}$/") }
  static get MAX_CLOSURES(): any { return R.once(this, 'MAX_CLOSURES', () => 60) }
  static get LEAD_MAX(): any { return R.once(this, 'LEAD_MAX', () => 10080) }

  static bounds($snapshot: any): any {
let $day: any; 
$day = ShopClock.date(R.at($snapshot, "date"));
return R.l(R.call($day, "setTimeFromTimeString", [R.at($snapshot, "from")]), R.call($day, "setTimeFromTimeString", [R.at($snapshot, "to")]));
  }

  static async config($bid: any): Promise<any> {
$bid = R.int($bid); 
return DeliverySchedule.fromJson(R.s((R.at((await MarketingSettings.group($bid, "website")), DeliverySchedule.KEY) ?? "")));
  }

  static cutoffAt($cutoff: any, $day: any): any {

return R.call((R.same(R.at($cutoff, "day"), DeliverySchedule.DAY_BEFORE) ? R.call($day, "subDay", []) : $day), "setTimeFromTimeString", [R.at($cutoff, "time")]);
  }

  static async days($bid: any, $fulfil: any, $now: any = null): Promise<any> {
$bid = R.int($bid); $fulfil = R.s($fulfil); 
return DeliverySchedule.daysFor((await DeliverySchedule.config($bid)), $fulfil, (await CheckoutFields.maxDays($bid)), ($now ?? ShopClock.now()));
  }

  static daysFor($cfg: any, $fulfil: any, $maxDays: any, $now: any): any {
let $week: any, $ready: any, $out: any, $i: any, $day: any, $ymd: any, $r: any, $slots: any, $s: any, $starts: any; $fulfil = R.s($fulfil); $maxDays = R.int($maxDays); 
$now = R.call(CarbonImmutable.instance($now), "setTimezone", [ShopClock.zone()]);
$week = DeliverySchedule.weekFor($cfg, $fulfil);
$ready = R.call($now, "addMinutes", [R.int(R.at($cfg, "lead"))]);
$out = R.l();
L1: for (($i = 0), ($day = R.call($now, "startOfDay", [])); (R.cmp($i, $maxDays) <= 0); (($i = R.num($i) + 1) - 1), ($day = R.call($day, "addDay", []))) {
$ymd = R.call($day, "toDateString", []);
L2: for (const [, v2] of R.each(R.at($cfg, "closed"))) {
$r = v2;
if (((R.cmp($ymd, R.at($r, "from")) >= 0) && (R.cmp($ymd, R.at($r, "to")) <= 0))) {
continue L1;
}
}
$slots = R.l();
L3: for (const [, v3] of R.each((R.at($week, R.prop($day, "dayOfWeek")) ?? R.l()))) {
$s = v3;
$starts = R.call($day, "setTimeFromTimeString", [R.at($s, "from")]);
if (R.t(R.call($starts, "lessThan", [$ready]))) {
continue L3;
}
if (((R.at($s, "cutoff") != null) && !R.t(R.call($now, "lessThan", [DeliverySchedule.cutoffAt(R.at($s, "cutoff"), $day)])))) {
continue L3;
}
$slots = R.put($slots, [R.NEXT], R.cp(R.add($s, R.m(["starts", $starts], ["ends", R.call($day, "setTimeFromTimeString", [R.at($s, "to")])]))));
}
if (!R.same($slots, R.l())) {
$out = R.put($out, [R.NEXT], R.m(["date", $ymd], ["slots", R.cp($slots)]));
}
}
return $out;
  }

  static async forPage($bid: any, $fulfilments: any, $lang: any): Promise<any> {
let $out: any, $fulfil: any; $bid = R.int($bid); $lang = R.s($lang); 
$out = R.l();
L4: for (const [, v4] of R.each($fulfilments)) {
$fulfil = v4;
$out = R.put($out, [$fulfil], R.cp(F.array_map((($day: any): any => R.m(["date", R.at($day, "date")], ["label", ShopClock.day(ShopClock.date(R.at($day, "date")), $lang)], ["slots", F.array_map((($s: any): any => R.m(["id", R.at($s, "id")], ["label", DeliverySchedule.label($s, $lang)])), R.at($day, "slots"))])), (await DeliverySchedule.days($bid, $fulfil)))));
}
return $out;
  }

  static fromJson($raw: any): any {
let $empty: any, $data: any; $raw = R.s($raw); 
$empty = R.m(["delivery", F.array_fill(0, 7, R.l())], ["pickup", null], ["closed", R.l()], ["lead", 0]);
$data = F.json_decode($raw, true);
if (!F.is_array($data)) {
return $empty;
}
try {
return DeliverySchedule.normalize($data, false);
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Validation\\ValidationException")) {
return $empty;
} else throw err
}
  }

  static fromSnapshot($raw: any): any {
let $date: any, $from: any, $to: any; 
if (!F.is_array($raw)) {
return null;
}
$date = R.s((R.at($raw, "date") ?? ""));
$from = R.s((R.at($raw, "from") ?? ""));
$to = R.s((R.at($raw, "to") ?? ""));
if (((!R.t(F.preg_match("/^\\d{4}-\\d{2}-\\d{2}$/", $date)) || !R.t(F.preg_match(DeliverySchedule.TIME, $from))) || !R.t(F.preg_match(DeliverySchedule.TIME, $to)))) {
return null;
}
return DeliverySchedule.snapshot($raw, $date);
  }

  static label($slot: any, $lang: any): any {
let $range: any, $name: any; $lang = R.s($lang); 
$range = ShopClock.range(R.s(R.at($slot, "from")), R.s(R.at($slot, "to")), $lang);
$name = F.trim(R.s((R.at($slot, (($lang === "en") ? "en" : "ar")) ?? "")));
return (($name === "") ? $range : (((R.s($name) + " (") + R.s($range)) + ")"));
  }

  static async lookup($bid: any, $fulfil: any, $date: any, $slotId: any): Promise<any> {
let $week: any, $dow: any, $slots: any, $s: any; $bid = R.int($bid); $fulfil = R.s($fulfil); 
if (((!F.is_string($date) || !R.t(F.preg_match("/^\\d{4}-\\d{2}-\\d{2}$/", $date))) || !F.filled($slotId))) {
return null;
}
$week = DeliverySchedule.weekFor((await DeliverySchedule.config($bid)), $fulfil);
$dow = R.prop(ShopClock.date($date), "dayOfWeek");
L5: for (const [, v5] of R.each(R.m([R.NEXT, (R.at($week, $dow) ?? R.l())], R.spread($week)))) {
$slots = v5;
L6: for (const [, v6] of R.each($slots)) {
$s = v6;
if (R.same(R.at($s, "id"), R.s($slotId))) {
return DeliverySchedule.snapshot($s, $date);
}
}
}
return null;
  }

  static normalize($data: any, $assignIds: any): any {
let $fail: any, $readCutoff: any, $week: any, $delivery: any, $pickup: any, $date: any, $ranges: any, $closed: any, $r: any, $from: any, $to: any, $lead: any; $assignIds = R.t($assignIds); 
$fail = (($msg: any): any => { $msg = R.s($msg); return R.raise(ValidationException.withMessages(R.m([DeliverySchedule.KEY, $msg]))) });
$readCutoff = (($raw: any, $from: any, $to: any): any => { let $time: any, $day: any, $lang: any; $from = R.s($from); $to = R.s($to); if (((($raw == null) || ($raw === "")) || (F.is_array($raw) && ((R.at($raw, "time") ?? "") === "")))) {
return null;
}
$time = (F.is_array($raw) ? R.s((R.at($raw, "time") ?? "")) : "");
$day = (F.is_array($raw) ? R.s((R.at($raw, "day") ?? DeliverySchedule.SAME_DAY)) : "");
if (!R.t(F.preg_match(DeliverySchedule.TIME, $time))) {
$fail(F.__("اكتب آخر وقت للحجز بالساعة والدقيقة."));
}
if (!F.in_array($day, R.l(DeliverySchedule.SAME_DAY, DeliverySchedule.DAY_BEFORE), true)) {
$fail(F.__("آخر وقت للحجز في يوم الفترة نفسه أو في اليوم السابق."));
}
if ((R.same($day, DeliverySchedule.SAME_DAY) && (R.cmp($time, $from) > 0))) {
$lang = ((R.call(F.app(), "getLocale", []) === "en") ? "en" : "ar");
$fail(F.__("آخر حجز لفترة :range بعد بدايتها — اجعله :from أو قبلها، أو في اليوم السابق.", R.m(["range", ShopClock.range($from, $to, $lang)], ["from", ShopClock.hm($from, $lang)])));
}
return R.m(["time", $time], ["day", $day]); });
$week = (($raw: any): any => { let $out: any, $d: any, $seen: any, $slots: any, $clean: any, $s: any, $from: any, $to: any, $ar: any, $en: any, $id: any, $row: any, $cutoff: any; $out = R.l();
L7: for (($d = 0); (R.cmp($d, 7) < 0); (($d = R.num($d) + 1) - 1)) {
$seen = R.l();
$slots = (F.is_array($raw) ? (R.at($raw, $d) ?? R.l()) : R.l());
if ((!F.is_array($slots) || (R.cmp(F.count($slots), DeliverySchedule.MAX_SLOTS) > 0))) {
$fail(F.__("لكل يومٍ :n فترات تسليمٍ على الأكثر.", R.m(["n", DeliverySchedule.MAX_SLOTS])));
}
$clean = R.l();
L8: for (const [, v8] of R.each(F.array_values($slots))) {
$s = v8;
$s = (F.is_array($s) ? $s : R.l());
$from = R.s((R.at($s, "from") ?? ""));
$to = R.s((R.at($s, "to") ?? ""));
if ((!R.t(F.preg_match(DeliverySchedule.TIME, $from)) || !R.t(F.preg_match(DeliverySchedule.TIME, $to)))) {
$fail(F.__("اكتب ساعتي البداية والنهاية لكل فترة تسليم."));
}
if ((R.cmp($to, $from) <= 0)) {
$fail(F.__("نهاية فترة التسليم بعد بدايتها، في اليوم نفسه."));
}
$ar = F.trim(R.s((R.at($s, "ar") ?? "")));
$en = F.trim(R.s((R.at($s, "en") ?? "")));
if (((R.cmp(F.mb_strlen($ar), DeliverySchedule.LABEL_MAX) > 0) || (R.cmp(F.mb_strlen($en), DeliverySchedule.LABEL_MAX) > 0))) {
$fail(F.__("اسم الفترة :n حرفًا على الأكثر.", R.m(["n", DeliverySchedule.LABEL_MAX])));
}
$id = R.s((R.at($s, "id") ?? ""));
if ((!R.t(F.preg_match(DeliverySchedule.ID, $id)) || (R.at($seen, $id) != null))) {
if (!R.t($assignIds)) {
$fail(F.__("فترةٌ بلا معرّف."));
}
L9: do {
$id = ("s" + R.s(F.bin2hex(F.random_bytes(3))));
} while ((R.at($seen, $id) != null));
}
$seen = R.put($seen, [$id], true);
$row = R.m(["id", $id], ["from", $from], ["to", $to], ["ar", $ar], ["en", $en]);
$cutoff = $readCutoff((R.at($s, "cutoff") ?? null), $from, $to);
if (($cutoff != null)) {
$row = R.put($row, ["cutoff"], R.cp($cutoff));
}
$clean = R.put($clean, [R.NEXT], R.cp($row));
}
F.usort($clean, (($a: any, $b: any): any => F.strcmp(R.at($a, "from"), R.at($b, "from"))));
$out = R.put($out, [R.NEXT], R.cp($clean));
}
return $out; });
$delivery = $week((R.at($data, "delivery") ?? R.l()));
$pickup = ((F.array_key_exists("pickup", $data) && (R.at($data, "pickup") != null)) ? $week(R.at($data, "pickup")) : null);
$date = (($v: any): any => { let $parsed: any; if ((($v == null) || ($v === ""))) {
return null;
}
$v = R.s($v);
$parsed = (R.t(F.preg_match("/^\\d{4}-\\d{2}-\\d{2}$/", $v)) ? CarbonImmutable.createFromFormat("!Y-m-d", $v) : false);
if ((($parsed === false) || !R.same(R.call($parsed, "format", ["Y-m-d"]), $v))) {
$fail(F.__("تاريخٌ غير صحيح في أيام الإغلاق."));
}
return $v; });
$ranges = (R.at($data, "closed") ?? R.l());
if ((!F.is_array($ranges) || (R.cmp(F.count($ranges), DeliverySchedule.MAX_CLOSURES) > 0))) {
$fail(F.__("أيام الإغلاق :n على الأكثر.", R.m(["n", DeliverySchedule.MAX_CLOSURES])));
}
$closed = R.l();
L10: for (const [, v10] of R.each(F.array_values($ranges))) {
$r = v10;
$from = $date((F.is_array($r) ? (R.at($r, "from") ?? null) : null));
$to = ($date((F.is_array($r) ? (R.at($r, "to") ?? null) : null)) ?? $from);
if (($from == null)) {
$fail(F.__("اختر تاريخ كل إغلاقٍ استثنائيّ."));
}
if ((R.cmp($to, $from) < 0)) {
$fail(F.__("نهاية الإغلاق قبل بدايته."));
}
$closed = R.put($closed, [R.NEXT], R.m(["from", $from], ["to", $to]));
}
F.usort($closed, (($a: any, $b: any): any => F.strcmp(R.at($a, "from"), R.at($b, "from"))));
$lead = (R.at($data, "lead") ?? 0);
if ((((!F.is_numeric($lead) || (R.int($lead) < 0)) || (R.cmp(R.int($lead), DeliverySchedule.LEAD_MAX) > 0)) || !R.eq(R.int($lead), $lead))) {
$fail(F.__("مدة التجهيز بالدقائق، من صفرٍ إلى أسبوع."));
}
return R.m(["delivery", $delivery], ["pickup", $pickup], ["closed", R.cp($closed)], ["lead", R.int($lead)]);
  }

  static async on($bid: any): Promise<any> {
$bid = R.int($bid); 
return ((R.at((await MarketingSettings.group($bid, "website")), DeliverySchedule.ON) ?? "0") === "1");
  }

  static async pick($bid: any, $fulfil: any, $date: any, $slotId: any, $now: any = null): Promise<any> {
let $day: any, $s: any; $bid = R.int($bid); $fulfil = R.s($fulfil); if ($date != null) $date = R.s($date); if ($slotId != null) $slotId = R.s($slotId); 
if ((!F.filled($date) || !F.filled($slotId))) {
return null;
}
L11: for (const [, v11] of R.each((await DeliverySchedule.days($bid, $fulfil, $now)))) {
$day = v11;
if (!R.same(R.at($day, "date"), $date)) {
continue L11;
}
L12: for (const [, v12] of R.each(R.at($day, "slots"))) {
$s = v12;
if (R.same(R.at($s, "id"), $slotId)) {
return DeliverySchedule.snapshot($s, $date);
}
}
}
return null;
  }

  static snapshot($slot: any, $date: any): any {
$date = R.s($date); 
return R.m(["id", R.s(R.at($slot, "id"))], ["date", $date], ["from", R.s(R.at($slot, "from"))], ["to", R.s(R.at($slot, "to"))], ["ar", R.s((R.at($slot, "ar") ?? ""))], ["en", R.s((R.at($slot, "en") ?? ""))]);
  }

  static async unavailableSays($bid: any, $lang: any): Promise<any> {
let $text: any; $bid = R.int($bid); $lang = R.s($lang); 
$text = F.trim(R.s((R.at((await MarketingSettings.group($bid, "website")), (($lang === "en") ? DeliverySchedule.UNAVAILABLE_EN : DeliverySchedule.UNAVAILABLE)) ?? "")));
return (($text === "") ? null : $text);
  }

  static weekFor($cfg: any, $fulfil: any): any {
$fulfil = R.s($fulfil); 
return ((R.same($fulfil, FlowerOrder.PICKUP) && (R.at($cfg, "pickup") != null)) ? R.at($cfg, "pickup") : R.at($cfg, "delivery"));
  }
}
R.register(DeliverySchedule)
