// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Period } from './Period.js'
import { Setting } from './Setting.js'
import { R, F, Carbon } from '../../runtime/index.js'

export class Policy {
  static fqcn = "App\\Support\\Archive\\Policy"
  static get REMOTE_DISK(): any { return R.once(this, 'REMOTE_DISK', () => "archive_remote_disk") }
  static get MIN_BYTES(): any { return R.once(this, 'MIN_BYTES', () => 512) }
  static get MAX_MB(): any { return R.once(this, 'MAX_MB', () => "archive_max_mb") }
  static get DEFAULT_MAX_MB(): any { return R.once(this, 'DEFAULT_MAX_MB', () => 500) }
  static get RETENTION_MONTHS(): any { return R.once(this, 'RETENTION_MONTHS', () => "archive_retention_months") }
  static get DEFAULT_RETENTION_MONTHS(): any { return R.once(this, 'DEFAULT_RETENTION_MONTHS', () => 12) }
  static get WEEKLY_RETENTION_WEEKS(): any { return R.once(this, 'WEEKLY_RETENTION_WEEKS', () => "archive_weekly_retention_weeks") }
  static get DEFAULT_WEEKLY_RETENTION_WEEKS(): any { return R.once(this, 'DEFAULT_WEEKLY_RETENTION_WEEKS', () => 12) }

  static async expiresAt($period: any, $now: any = null): Promise<any> {
let $at: any, $weeks: any, $months: any; 
$at = R.call(($now ?? Carbon.now()), "copy", []);
if (R.same(R.prop($period, "type"), Period.WEEKLY)) {
$weeks = (await Policy.retentionWeeks());
return ((R.cmp($weeks, 0) > 0) ? R.call($at, "addWeeks", [$weeks]) : null);
}
$months = (await Policy.retentionMonths());
return ((R.cmp($months, 0) > 0) ? R.call($at, "addMonthsNoOverflow", [$months]) : null);
  }

  static async maxBytes(): Promise<any> {
let $raw: any, $mb: any; 
$raw = (await Policy.raw(Policy.MAX_MB));
$mb = ((($raw == null) || ($raw === "")) ? Policy.DEFAULT_MAX_MB : F.max(0, R.int($raw)));
return (($mb === 0) ? Number.MAX_SAFE_INTEGER : ((R.num($mb) * 1024) * 1024));
  }

  static async raw($key: any): Promise<any> {
let $value: any; $key = R.s($key); 
$value = (await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "value", ["value"]));
return (($value == null) ? null : R.s($value));
  }

  static async remoteDisk(): Promise<any> {
let $name: any; 
$name = F.trim(R.s(((await Policy.raw(Policy.REMOTE_DISK)) ?? "")));
if (((($name === "") || ($name === "local")) || ($name === "public"))) {
return null;
}
if (!F.is_array(F.config(("" + "filesystems.disks." + R.s($name))))) {
return null;
}
return $name;
  }

  static async retentionMonths(): Promise<any> {
let $value: any; 
$value = (await Policy.raw(Policy.RETENTION_MONTHS));
if ((($value == null) || ($value === ""))) {
return Policy.DEFAULT_RETENTION_MONTHS;
}
return F.max(0, R.int($value));
  }

  static async retentionWeeks(): Promise<any> {
let $value: any; 
$value = (await Policy.raw(Policy.WEEKLY_RETENTION_WEEKS));
if ((($value == null) || ($value === ""))) {
return Policy.DEFAULT_WEEKLY_RETENTION_WEEKS;
}
return F.max(0, R.int($value));
  }

  static async sizeVerdict($bytes: any): Promise<any> {
$bytes = R.int($bytes); 
if ((R.cmp($bytes, Policy.MIN_BYTES) < 0)) {
return F.__("ملفّ الأرشيف أصغر من أن يكون صحيحًا.");
}
if ((R.cmp($bytes, (await Policy.maxBytes())) > 0)) {
return F.__("حجم الأرشيف :size ميجابايت — تجاوز الحدّ المسموح :max.", R.m(["size", R.int(F.round(R.div(R.num($bytes), 1048576)))], ["max", R.int(F.round(R.div(R.num((await Policy.maxBytes())), 1048576)))]));
}
return null;
  }
}
R.register(Policy)
