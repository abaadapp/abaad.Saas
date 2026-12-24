// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ShopClock } from './ShopClock.js'
import { MarketingSettings } from './MarketingSettings.js'
import { RibbonTexts } from './RibbonTexts.js'
import { R, F, CarbonImmutable, ValidationException } from '../../runtime/index.js'

export class OrderWindow {
  static fqcn = "App\\Support\\Store\\OrderWindow"
  static get MESSAGE_ON(): any { return R.once(this, 'MESSAGE_ON', () => "store_closed_message_on") }
  static get MESSAGE_EN(): any { return R.once(this, 'MESSAGE_EN', () => "store_closed_message_en") }
  static get MESSAGE(): any { return R.once(this, 'MESSAGE', () => "store_closed_message") }
  static get MANUAL(): any { return R.once(this, 'MANUAL', () => "store_allow_orders") }
  static get ON(): any { return R.once(this, 'ON', () => "store_order_schedule_on") }
  static get KEY(): any { return R.once(this, 'KEY', () => "store_order_schedule") }
  static get HORIZON_DAYS(): any { return R.once(this, 'HORIZON_DAYS', () => 400) }
  static get MAX_WINDOWS(): any { return R.once(this, 'MAX_WINDOWS', () => 4) }
  static get TIME(): any { return R.once(this, 'TIME', () => "/^([01]\\d|2[0-3]):[0-5]\\d$/") }
  static get DATE(): any { return R.once(this, 'DATE', () => "/^\\d{4}-\\d{2}-\\d{2}$/") }
  static get MAX_CLOSURES(): any { return R.once(this, 'MAX_CLOSURES', () => 60) }

  static evaluate($schedule: any, $at: any): any {
let $today: any, $day: any, $start: any, $end: any; 
$at = R.call(CarbonImmutable.instance($at), "setTimezone", [ShopClock.zone()]);
$today = R.call($at, "startOfDay", []);
L1: for (const [, v1] of R.each(R.l(R.call($today, "subDay", []), $today))) {
$day = v1;
L2: for (const [, v2] of R.each(OrderWindow.windowsOn($schedule, $day))) {
$start = R.at(v2, 0); $end = R.at(v2, 1);
if ((R.t(R.call($start, "lessThanOrEqualTo", [$at])) && R.t(R.call($at, "lessThan", [$end])))) {
return R.m(["open", true], ["why", null], ["next", null]);
}
}
}
return R.m(["open", false], ["why", "schedule"], ["next", OrderWindow.nextOpening($schedule, $at)]);
  }

  static fill($text: any, $next: any, $lang: any): any {
let _t1: any, $lines: any, $out: any, $line: any, $result: any; $text = R.s($text); $lang = R.s($lang); 
$lines = (R.t(_t1 = F.preg_split("/\\R/u", F.trim(F.str_replace("\r\n", "\n", $text)))) ? _t1 : R.l());
$out = R.l();
L3: for (const [, v3] of R.each($lines)) {
$line = v3;
if ((F.str_contains($line, "{next_open_date}") || F.str_contains($line, "{next_open_time}"))) {
if (($next == null)) {
continue L3;
}
$line = F.strtr($line, R.m(["{next_open_date}", ShopClock.day($next, $lang)], ["{next_open_time}", ShopClock.time($next, $lang)]));
}
$out = R.put($out, [R.NEXT], R.cp(F.rtrim($line)));
}
$result = F.trim(F.implode("\n", R.cp($out)));
return (($result === "") ? null : $result);
  }

  static fromJson($raw: any): any {
let $empty: any, $data: any; $raw = R.s($raw); 
$empty = R.m(["week", F.array_fill(0, 7, R.l())], ["starts", null], ["ends", null], ["closed", R.l()]);
$data = F.json_decode($raw, true);
if (!F.is_array($data)) {
return $empty;
}
try {
return OrderWindow.normalize($data);
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Validation\\ValidationException")) {
return $empty;
} else throw err
}
  }

  static async message($bid: any, $lang: any, $status: any = null): Promise<any> {
let $site: any, $fallback: any, $text: any; $bid = R.int($bid); $lang = R.s($lang); 
$status ??= (await OrderWindow.status($bid));
$site = (await MarketingSettings.group($bid, "website"));
$fallback = R.at(RibbonTexts.for($lang), "closed");
if (((R.at($site, OrderWindow.MESSAGE_ON) ?? "0") !== "1")) {
return $fallback;
}
$text = R.s((R.at($site, (($lang === "en") ? OrderWindow.MESSAGE_EN : OrderWindow.MESSAGE)) ?? ""));
return (OrderWindow.fill($text, R.at($status, "next"), $lang) ?? $fallback);
  }

  static nextOpening($schedule: any, $at: any): any {
let $day: any, $i: any, $starts: any; 
$day = R.call($at, "startOfDay", []);
L4: for (($i = 0); (R.cmp($i, OrderWindow.HORIZON_DAYS) <= 0); (($i = R.num($i) + 1) - 1), ($day = R.call($day, "addDay", []))) {
$starts = R.cp(F.array_filter(F.array_map((($w: any): any => R.at($w, 0)), OrderWindow.windowsOn($schedule, $day)), (($start: any): any => R.call($start, "greaterThan", [$at]))));
if (!R.same($starts, R.l())) {
F.usort($starts, (($a: any, $b: any): any => R.cmp($a, $b)));
return R.at($starts, 0);
}
}
return null;
  }

  static normalize($data: any): any {
let $fail: any, $week: any, $d: any, $windows: any, $clean: any, $w: any, $from: any, $to: any, $date: any, $starts: any, $ends: any, $closed: any, $ranges: any, $r: any; 
$fail = (($msg: any): any => { $msg = R.s($msg); return R.raise(ValidationException.withMessages(R.m([OrderWindow.KEY, $msg]))) });
$week = R.l();
L5: for (($d = 0); (R.cmp($d, 7) < 0); (($d = R.num($d) + 1) - 1)) {
$windows = (R.at(R.at($data, "week"), $d) ?? R.l());
if ((!F.is_array($windows) || (R.cmp(F.count($windows), OrderWindow.MAX_WINDOWS) > 0))) {
$fail(F.__("لكل يومٍ :n فترات استقبالٍ على الأكثر.", R.m(["n", OrderWindow.MAX_WINDOWS])));
}
$clean = R.l();
L6: for (const [, v6] of R.each(F.array_values($windows))) {
$w = v6;
$from = (F.is_array($w) ? R.s((R.at($w, "from") ?? "")) : "");
$to = (F.is_array($w) ? R.s((R.at($w, "to") ?? "")) : "");
if ((!R.t(F.preg_match(OrderWindow.TIME, $from)) || !R.t(F.preg_match(OrderWindow.TIME, $to)))) {
$fail(F.__("اكتب ساعتي البداية والنهاية لكل فترة استقبال."));
}
$clean = R.put($clean, [R.NEXT], R.m(["from", $from], ["to", $to]));
}
F.usort($clean, (($a: any, $b: any): any => F.strcmp(R.at($a, "from"), R.at($b, "from"))));
$week = R.put($week, [R.NEXT], R.cp($clean));
}
$date = (($v: any): any => { let $parsed: any; if ((($v == null) || ($v === ""))) {
return null;
}
$v = R.s($v);
$parsed = (R.t(F.preg_match(OrderWindow.DATE, $v)) ? CarbonImmutable.createFromFormat("!Y-m-d", $v) : false);
if ((($parsed === false) || !R.same(R.call($parsed, "format", ["Y-m-d"]), $v))) {
$fail(F.__("تاريخٌ غير صحيح في جدول الاستقبال."));
}
return $v; });
$starts = $date((R.at($data, "starts") ?? null));
$ends = $date((R.at($data, "ends") ?? null));
if (((($starts != null) && ($ends != null)) && (R.cmp($ends, $starts) < 0))) {
$fail(F.__("تاريخ نهاية الاستقبال قبل تاريخ بدايته."));
}
$closed = R.l();
$ranges = (R.at($data, "closed") ?? R.l());
if ((!F.is_array($ranges) || (R.cmp(F.count($ranges), OrderWindow.MAX_CLOSURES) > 0))) {
$fail(F.__("أيام الإغلاق :n على الأكثر.", R.m(["n", OrderWindow.MAX_CLOSURES])));
}
L7: for (const [, v7] of R.each(F.array_values($ranges))) {
$r = v7;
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
return R.m(["week", R.cp($week)], ["starts", $starts], ["ends", $ends], ["closed", R.cp($closed)]);
  }

  static async open($bid: any): Promise<any> {
$bid = R.int($bid); 
return R.at((await OrderWindow.status($bid)), "open");
  }

  static async status($bid: any, $at: any = null): Promise<any> {
let $site: any; $bid = R.int($bid); 
$site = (await MarketingSettings.group($bid, "website"));
if (((R.at($site, OrderWindow.MANUAL) ?? "1") !== "1")) {
return R.m(["open", false], ["why", "manual"], ["next", null]);
}
if (((R.at($site, OrderWindow.ON) ?? "0") !== "1")) {
return R.m(["open", true], ["why", null], ["next", null]);
}
return OrderWindow.evaluate(OrderWindow.fromJson(R.s((R.at($site, OrderWindow.KEY) ?? ""))), ($at ?? ShopClock.now()));
  }

  static takesOrdersOn($schedule: any, $ymd: any): any {
let $range: any; $ymd = R.s($ymd); 
if ((((R.at($schedule, "starts") ?? null) != null) && (R.cmp($ymd, R.at($schedule, "starts")) < 0))) {
return false;
}
if ((((R.at($schedule, "ends") ?? null) != null) && (R.cmp($ymd, R.at($schedule, "ends")) > 0))) {
return false;
}
L8: for (const [, v8] of R.each((R.at($schedule, "closed") ?? R.l()))) {
$range = v8;
if (((R.cmp($ymd, R.at($range, "from")) >= 0) && (R.cmp($ymd, R.at($range, "to")) <= 0))) {
return false;
}
}
return true;
  }

  static windowsOn($schedule: any, $day: any): any {
let $midnight: any, $tomorrowOpen: any, $out: any, $w: any, $start: any, $end: any; 
if (!R.t(OrderWindow.takesOrdersOn($schedule, R.call($day, "toDateString", [])))) {
return R.l();
}
$midnight = R.call($day, "addDay", []);
$tomorrowOpen = OrderWindow.takesOrdersOn($schedule, R.call($midnight, "toDateString", []));
$out = R.l();
L9: for (const [, v9] of R.each((R.at(R.at($schedule, "week"), R.prop($day, "dayOfWeek")) ?? R.l()))) {
$w = v9;
$start = R.call($day, "setTimeFromTimeString", [R.at($w, "from")]);
$end = R.call($day, "setTimeFromTimeString", [R.at($w, "to")]);
if (R.t(R.call($end, "lessThanOrEqualTo", [$start]))) {
$end = R.call($end, "addDay", []);
}
if ((!R.t($tomorrowOpen) && R.t(R.call($end, "greaterThan", [$midnight])))) {
$end = $midnight;
}
$out = R.put($out, [R.NEXT], R.l($start, $end));
}
return $out;
  }
}
R.register(OrderWindow)
