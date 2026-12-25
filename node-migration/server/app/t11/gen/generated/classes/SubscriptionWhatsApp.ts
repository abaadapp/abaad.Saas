// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { MerchantAccount } from './MerchantAccount.js'
import { Setting } from './Setting.js'
import { Tenancy } from './Tenancy.js'
import { SetLocale } from './SetLocale.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { R, F, Cache } from '../../runtime/index.js'

export class SubscriptionWhatsApp {
  static fqcn = "App\\Support\\SubscriptionWhatsApp"
  static get TEMPLATES(): any { return R.once(this, 'TEMPLATES', () => R.m(["before", R.m(["name", "abaad_subscription_ends_soon"], ["bodies", R.m(["ar", "مرحبًا، ينتهي اشتراك متجرك {{1}} في أبعاد بتاريخ {{2}}. بياناتك محفوظة، وللتجديد راسلنا على هذا الرقم."], ["en", "Hello, the Abaad subscription for your store {{1}} ends on {{2}}. Your data is safe, and to renew just message us on this number."])])], ["today", R.m(["name", "abaad_subscription_ends_today"], ["bodies", R.m(["ar", "مرحبًا، ينتهي اشتراك متجرك {{1}} في أبعاد اليوم {{2}}، ويبقى النظام يعمل اليوم كاملًا. للتجديد راسلنا على هذا الرقم."], ["en", "Hello, the Abaad subscription for your store {{1}} ends today, {{2}}, and the system keeps working for the whole day. To renew, message us on this number."])])], ["grace", R.m(["name", "abaad_subscription_grace"], ["bodies", R.m(["ar", "مرحبًا، انتهى اشتراك متجرك {{1}} في أبعاد بتاريخ {{2}}، ويعمل النظام حتى نهاية يوم {{3}} ثم يتوقف. بياناتك محفوظة، وللتجديد راسلنا على هذا الرقم."], ["en", "Hello, the Abaad subscription for your store {{1}} ended on {{2}}. The system keeps working until the end of {{3}} and then stops. Your data is safe, and to renew just message us on this number."])])], ["locked", R.m(["name", "abaad_subscription_locked"], ["bodies", R.m(["ar", "مرحبًا، توقف نظام متجرك {{1}} في أبعاد لانتهاء الاشتراك بتاريخ {{2}}. بياناتك محفوظة كما هي ولا يُحذف شيء، وللتجديد راسلنا على هذا الرقم."], ["en", "Hello, the Abaad system for your store {{1}} has stopped because the subscription ended on {{2}}. Your data is kept as it is and nothing is deleted. To renew, message us on this number."])])])) }
  static get ONCE_HOURS(): any { return R.once(this, 'ONCE_HOURS', () => 36) }
  static get LANGUAGES(): any { return R.once(this, 'LANGUAGES', () => R.l("ar", "en")) }
  static get LANGUAGE(): any { return R.once(this, 'LANGUAGE', () => "ar") }

  static approvedLanguage($template: any, $wanted: any, $statuses: any): any {
let $language: any; if ($template != null) $template = R.s($template); $wanted = R.s($wanted); 
if (($template == null)) {
return null;
}
L1: for (const [, v1] of R.each(F.array_unique(R.l($wanted, SubscriptionWhatsApp.LANGUAGE)))) {
$language = v1;
if (R.same((R.at($statuses, SubscriptionWhatsApp.key($template, $language)) ?? null), WhatsAppTemplates.APPROVED)) {
return $language;
}
}
return null;
  }

  static base($language: any): any {
$language = R.s($language); 
return F.strtolower(R.at(F.explode("_", $language), 0));
  }

  static key($name: any, $language: any): any {
$name = R.s($name); $language = R.s($language); 
return ((R.s($name) + "|") + R.s($language));
  }

  static async language($business: any): Promise<any> {
let $candidates: any, $locale: any; 
$candidates = R.l(R.prop((await MerchantAccount.owner($business)), "locale"), (await R.call(R.call(Setting.query().where("business_id", R.prop($business, "id")), "where", ["key", "locale"]), "value", ["value"])), (await Tenancy.platform("locale")));
L2: for (const [, v2] of R.each($candidates)) {
$locale = v2;
if ((F.in_array($locale, SetLocale.SUPPORTED, true) && F.in_array($locale, SubscriptionWhatsApp.LANGUAGES, true))) {
return $locale;
}
}
return SubscriptionWhatsApp.LANGUAGE;
  }

  static async line(): Promise<any> {
let $line: any; 
$line = (await WhatsAppConnections.platform());
return (((($line != null) && F.filled(R.prop($line, "phone_number_id"))) && F.filled(R.prop($line, "access_token"))) ? $line : null);
  }

  static phone($business: any): any {

return WhatsAppPhone.normalize(R.s(R.prop($business, "phone")));
  }

  static async send($business: any, $stage: any, $line: any, $statuses: any): Promise<any> {
let $to: any, $template: any, $language: any, $key: any, $r: any; $stage = R.s($stage); 
if (R.t(R.prop($business, "is_demo"))) {
return "demo";
}
$to = SubscriptionWhatsApp.phone($business);
if (($to == null)) {
return "no_phone";
}
if (($line == null)) {
return "no_line";
}
$template = (R.at(R.at(SubscriptionWhatsApp.TEMPLATES, $stage), "name") ?? null);
$language = SubscriptionWhatsApp.approvedLanguage($template, (await SubscriptionWhatsApp.language($business)), $statuses);
if ((($template == null) || ($language == null))) {
return "not_approved";
}
$key = ((((("subscription-whatsapp:" + R.s(R.prop($business, "id"))) + ":") + R.s($stage)) + ":") + R.s(R.call(F.now(), "toDateString", [])));
if (!R.t((await Cache.add($key, 1, R.call(F.now(), "addHours", [SubscriptionWhatsApp.ONCE_HOURS]))))) {
return "already";
}
$r = (await MetaWhatsAppClient.sendTemplate($line, $to, $template, $language, (await SubscriptionWhatsApp.variables($business, $stage, $language))));
if (!R.t(R.at($r, "ok"))) {
(await Cache.forget($key));
return ("failed:" + R.s((R.at($r, "code") ?? "unknown")));
}
return "sent";
  }

  static async statuses($line: any): Promise<any> {
let $read: any, $mine: any, $out: any, $row: any, $name: any, $language: any; 
if (F.blank(R.prop($line, "waba_id"))) {
return null;
}
$read = (await MetaWhatsAppClient.templateRows($line));
if (!R.t(R.at($read, "ok"))) {
return null;
}
$mine = F.array_column(SubscriptionWhatsApp.TEMPLATES, "name");
$out = R.l();
L3: for (const [, v3] of R.each(R.at($read, "rows"))) {
$row = v3;
$name = R.s((R.at($row, "name") ?? ""));
$language = SubscriptionWhatsApp.base(R.s((R.at($row, "language") ?? "")));
if ((F.in_array($name, $mine, true) && F.in_array($language, SubscriptionWhatsApp.LANGUAGES, true))) {
$out = R.put($out, [SubscriptionWhatsApp.key($name, $language)], R.cp(F.strtoupper(R.s((R.at($row, "status") ?? "")))));
}
}
return $out;
  }

  static tail($phone: any): any {
if ($phone != null) $phone = R.s($phone); 
return (($phone == null) ? "—" : ("…" + F.substr($phone, (-4))));
  }

  static async variables($business: any, $stage: any, $language: any = SubscriptionWhatsApp.LANGUAGE): Promise<any> {
let $name: any, $vars: any; $stage = R.s($stage); $language = R.s($language); 
$name = ((($language === "en") && F.filled(R.prop($business, "name_en"))) ? R.s(R.prop($business, "name_en")) : R.s(R.prop($business, "name")));
$vars = R.l($name, R.s(R.call(R.prop($business, "ends_at"), "format", ["Y-m-d"], true)));
if (($stage === "grace")) {
$vars = R.put($vars, [R.NEXT], R.s(R.call((await Tenancy.locksAt($business)), "format", ["Y-m-d"], true)));
}
return $vars;
  }
}
R.register(SubscriptionWhatsApp)
