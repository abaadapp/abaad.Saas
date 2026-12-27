// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { InstagramLink } from './InstagramLink.js'
import { WhatsAppBusinessApp } from './WhatsAppBusinessApp.js'
import { Agreement } from './Agreement.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { PlanFeatures } from './PlanFeatures.js'
import { GoogleReviews } from './GoogleReviews.js'
import { MarketingSettings } from './MarketingSettings.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { PaymobSettings } from './PaymobSettings.js'
import { R, F } from '../../runtime/index.js'

export class Integrations {
  static fqcn = "App\\Support\\Integrations"
  static get ALL(): any { return R.once(this, 'ALL', () => R.l(Integrations.GOOGLE, Integrations.WHATSAPP, Integrations.WHATSAPP_BUSINESS, Integrations.INSTAGRAM, Integrations.PAYMOB)) }
  static get INSTAGRAM(): any { return R.once(this, 'INSTAGRAM', () => "instagram") }
  static get WHATSAPP_BUSINESS(): any { return R.once(this, 'WHATSAPP_BUSINESS', () => "whatsapp_business") }
  static get WHATSAPP(): any { return R.once(this, 'WHATSAPP', () => "whatsapp") }
  static get CATALOG(): any { return R.once(this, 'CATALOG', () => R.m([Integrations.GOOGLE, R.m(["name", "خرائط Google"], ["site", "google.com/maps"], ["line", "حدِّد محلّك على الخرائط: يصل إليه الزبون، وتُقرأ تقييماتُه هنا، ويُطبع رمزُ التقييم على الإيصال."], ["category", "الظهور والوصول"], ["tint", "#ea4335"], ["route", "admin.integrations.google"], ["feature", null])], [Integrations.WHATSAPP, R.m(["name", "واتساب API"], ["site", "business.whatsapp.com"], ["line", "رقمٌ مخصّصٌ للنظام — يصل العميل خبرُ طلبه على واتساب لحظةَ تغيّره، بلا أن يتّصل به أحد."], ["category", "التواصل"], ["tint", "#25d366"], ["route", "admin.integrations.whatsapp"], ["feature", "whatsapp"])], [Integrations.WHATSAPP_BUSINESS, R.m(["name", "واتساب بزنس"], ["site", "business.whatsapp.com"], ["line", "أبقِ رقمك على تطبيق واتساب للأعمال في هاتفك — ويصل أبعاد معه، فتردّ من الهاتف ومن النظام."], ["category", "التواصل"], ["tint", "#25d366"], ["route", "admin.integrations.whatsapp.business"], ["feature", "whatsapp"])], [Integrations.INSTAGRAM, R.m(["name", "إنستقرام"], ["site", "instagram.com"], ["line", "اربط حساب متجرك الاحترافي بضغطة — لتصل تعليقاتُه ورسائلُه أبعاد."], ["category", "التواصل"], ["tint", "#e1306c"], ["route", "admin.integrations.instagram"], ["feature", null])], [Integrations.PAYMOB, R.m(["name", "Paymob"], ["site", "paymob.com"], ["line", "يدفع زبونُك على موقعك بالبطاقة — وبـApple Pay إن فعّلته Paymob لحسابك. المفاتيحُ مفاتيحُك، والمالُ يصل حسابَك."], ["category", "المدفوعات"], ["tint", "#1a3fbf"], ["route", "admin.integrations.paymob"], ["feature", null])])) }
  static get GOOGLE(): any { return R.once(this, 'GOOGLE', () => "google") }
  static get PAYMOB(): any { return R.once(this, 'PAYMOB', () => "paymob") }

  static built($key: any): any {
$key = R.s($key); 
return ((R.at(R.at(Integrations.CATALOG, $key), "route") ?? null) != null);
  }

  static async cards($business: any): Promise<any> {
let $keys: any; 
$keys = F.array_values((await F.array_filter(Integrations.ALL, (async ($k: any) => { let _t1c1: any; $k = R.s($k); return (_t1c1 = $k, (R.same(_t1c1, Integrations.INSTAGRAM)) ? (await InstagramLink.visible($business)) : (R.same(_t1c1, Integrations.WHATSAPP_BUSINESS)) ? (await WhatsAppBusinessApp.visible($business)) : (R.same(_t1c1, Integrations.WHATSAPP)) ? (R.t((await Integrations.hasOwnApiNumber($business))) || (R.t((await Agreement.strictIntegrations($business))) && R.t((await WhatsAppFeature.apiPurchased($business))))) : true) }))));
return (await F.array_map((async ($key: any) => { let $tool: any, $feature: any; $key = R.s($key); $tool = R.at(Integrations.CATALOG, $key);
$feature = R.at($tool, "feature");
return R.m(["key", $key], ["name", F.__(R.at($tool, "name"))], ["site", R.at($tool, "site")], ["line", F.__(R.at($tool, "line"))], ["category", F.__(R.at($tool, "category"))], ["tint", R.at($tool, "tint")], ["route", R.at($tool, "route")], ["built", Integrations.built($key)], ["licensed", (($feature == null) || R.t((($feature === "whatsapp") ? (await WhatsAppFeature.opens($business)) : (await PlanFeatures.allows($business, $feature)))))], ["status", (await Integrations.status($key, $business))]); }), $keys));
  }

  static async googleStatus($business: any): Promise<any> {
let $placeId: any, $key: any, $started: any; 
$placeId = R.at((await GoogleReviews.forBusiness(R.prop($business, "id"))), "place_id");
$key = (await GoogleReviews.apiKey(R.prop($business, "id")));
$started = (R.at((await MarketingSettings.group(R.prop($business, "id"), "connect")), "google_setup_started") === "1");
if ((($placeId != null) && ($key != null))) {
return Integrations.state("ready");
}
return Integrations.state(((R.t($started) || ($placeId != null)) ? "partial" : "off"));
  }

  static async hasOwnApiNumber($business: any): Promise<any> {
let $line: any; 
$line = (await WhatsAppConnections.forBusinessKind(R.int(R.prop($business, "id")), WhatsAppConnection.KIND_API));
return (($line != null) && !R.same(R.prop($line, "status"), WhatsAppConnection.INACTIVE));
  }

  static state($state: any): any {
let _t1: any; $state = R.s($state); 
return R.m(["state", $state], ["label", F.__((_t1 = $state, (_t1 === "ready") ? "مربوط" : (_t1 === "partial") ? "لم يكتمل" : (_t1 === "off") ? "غير مربوط" : "لم يُهيّأ بعد"))]);
  }

  static async status($key: any, $business: any): Promise<any> {
let _t1: any, _t2: any; $key = R.s($key); 
return (_t1 = $key, (R.same(_t1, Integrations.GOOGLE)) ? (await Integrations.googleStatus($business)) : (R.same(_t1, Integrations.WHATSAPP)) ? (await Integrations.whatsappStatus($business)) : (R.same(_t1, Integrations.WHATSAPP_BUSINESS)) ? (await Integrations.whatsappBusinessStatus($business)) : (R.same(_t1, Integrations.INSTAGRAM)) ? Integrations.state((_t2 = (R.at(InstagramLink.view((await InstagramLink.forBusiness(R.int(R.prop($business, "id"))))), "state") ?? null), (_t2 === "connected") ? "ready" : (_t2 === "needs_relink") ? "partial" : "off")) : (R.same(_t1, Integrations.PAYMOB)) ? Integrations.state((await PaymobSettings.state(R.int(R.prop($business, "id"))))) : Integrations.state("unbuilt"));
  }

  static async whatsappBusinessStatus($business: any): Promise<any> {
let $line: any; 
$line = (await WhatsAppBusinessApp.line($business));
if ((($line == null) || R.same(R.prop($line, "status"), WhatsAppConnection.INACTIVE))) {
return Integrations.state("off");
}
return Integrations.state((((await WhatsAppConnections.resolveConnection($business, $line)) != null) ? "ready" : "partial"));
  }

  static async whatsappStatus($business: any): Promise<any> {
let $readiness: any, $app: any, $api: any; 
$readiness = (await WhatsAppFeature.readiness($business));
$app = (await WhatsAppBusinessApp.line($business));
if (((($app != null) && !R.same(R.prop($app, "status"), WhatsAppConnection.INACTIVE)) && R.t((await Integrations.hasOwnApiNumber($business))))) {
$api = (await WhatsAppConnections.forBusinessKind(R.int(R.prop($business, "id")), WhatsAppConnection.KIND_API));
return Integrations.state(((R.t(R.at($readiness, "ready")) && ((await WhatsAppConnections.resolveConnection($business, $api)) != null)) ? "ready" : "partial"));
}
if (R.t(R.at($readiness, "ready"))) {
return Integrations.state("ready");
}
return Integrations.state((R.t(R.at($readiness, "connected")) ? "partial" : "off"));
  }
}
R.register(Integrations)
