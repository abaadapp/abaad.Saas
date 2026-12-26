// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StoreLegalVersion } from './StoreLegalVersion.js'
import { MerchantData } from './MerchantData.js'
import { MarketingSettings } from './MarketingSettings.js'
import { Business } from './Business.js'
import { Domains } from './Domains.js'
import { Commerce } from './Commerce.js'
import { Paymob } from './Paymob.js'
import { Seo } from './Seo.js'
import { StoreTerms } from './StoreTerms.js'
import { LegalTemplates } from './LegalTemplates.js'
import { R, F, HtmlString } from '../../runtime/index.js'

export class StoreLegal {
  static fqcn = "App\\Support\\Store\\StoreLegal"
  static get MAX(): any { return R.once(this, 'MAX', () => 30000) }
  static get PATHS(): any { return R.once(this, 'PATHS', () => R.m([StoreLegal.PRIVACY, "privacy-policy"], [StoreLegal.DELETION, "data-deletion"], [StoreLegal.TERMS, "terms"])) }
  static get PRIVACY(): any { return R.once(this, 'PRIVACY', () => "privacy") }
  static get DELETION(): any { return R.once(this, 'DELETION', () => "deletion") }
  static get TERMS(): any { return R.once(this, 'TERMS', () => "terms") }
  static get KINDS(): any { return R.once(this, 'KINDS', () => R.l(StoreLegal.PRIVACY, StoreLegal.DELETION, StoreLegal.TERMS)) }
  static get LEGAL_NAME(): any { return R.once(this, 'LEGAL_NAME', () => "store_legal_name") }
  static get LEGAL_EMAIL(): any { return R.once(this, 'LEGAL_EMAIL', () => "store_legal_email") }
  static get TERMS_PUBLIC(): any { return R.once(this, 'TERMS_PUBLIC', () => "store_terms_public") }

  static blocks($text: any): any {
let $out: any, $para: any, $list: any, $flush: any, $line: any; $text = R.s($text); 
$out = R.l();
$para = R.l();
$list = R.l();
$flush = ((): any => { if (!R.same($para, R.l())) {
$out = R.put($out, [R.NEXT], R.m(["type", "p"], ["text", F.implode("\n", R.cp($para))]));
$para = R.l();
}
if (!R.same($list, R.l())) {
$out = R.put($out, [R.NEXT], R.m(["type", "ul"], ["items", R.cp($list)]));
$list = R.l();
} });
L1: for (const [, v1] of R.each(F.explode("\n", StoreLegal.clean($text)))) {
$line = v1;
$line = F.trim($line);
if (($line === "")) {
$flush();
} else if (F.str_starts_with($line, "## ")) {
$flush();
$out = R.put($out, [R.NEXT], R.m(["type", "h"], ["text", F.trim(F.substr($line, 3))]));
} else if (F.str_starts_with($line, "- ")) {
if (!R.same($para, R.l())) {
$out = R.put($out, [R.NEXT], R.m(["type", "p"], ["text", F.implode("\n", R.cp($para))]));
$para = R.l();
}
$list = R.put($list, [R.NEXT], R.cp(F.trim(F.substr($line, 2))));
} else {
if (!R.same($list, R.l())) {
$out = R.put($out, [R.NEXT], R.m(["type", "ul"], ["items", R.cp($list)]));
$list = R.l();
}
$para = R.put($para, [R.NEXT], R.cp($line));
}
}
$flush();
return $out;
  }

  static bodyFor($published: any, $lang: any): any {
let $mine: any, $other: any; $lang = R.s($lang); 
$mine = (($lang === "en") ? R.at($published, "en") : R.at($published, "ar"));
$other = (($lang === "en") ? R.at($published, "ar") : R.at($published, "en"));
return ((F.trim($mine) !== "") ? $mine : $other);
  }

  static clean($text: any): any {
if ($text != null) $text = R.s($text); 
return F.trim(F.str_replace(R.l("\r\n", "\r"), "\n", R.s($text)));
  }

  static async draftRow($bid: any, $kind: any): Promise<any> {
$bid = R.int($bid); $kind = R.s($kind); 
return (await R.call(R.call(R.call(StoreLegalVersion.query().where("business_id", $bid), "where", ["kind", $kind]), "where", ["version", StoreLegalVersion.DRAFT]), "first", []));
  }

  static async facts($bid: any): Promise<any> {
let $identity: any, $site: any, $whatsapp: any, _t1: any; $bid = R.int($bid); 
$identity = (await MerchantData.identity($bid));
$site = (await MarketingSettings.group($bid, "website"));
$whatsapp = F.trim(R.s((R.at($site, "store_whatsapp") ?? "")));
return R.m(["store_name", F.trim(R.s(R.at($identity, "name")))], ["legal_name", F.trim(R.s((R.at($site, StoreLegal.LEGAL_NAME) ?? "")))], ["email", (R.t(_t1 = F.trim(R.s((R.at($site, StoreLegal.LEGAL_EMAIL) ?? "")))) ? _t1 : F.trim(R.s(R.at($identity, "email"))))], ["phone", F.trim(R.s(((await R.call(Business.query().whereKey($bid), "value", ["phone"])) ?? "")))], ["whatsapp", $whatsapp], ["website", R.s(((await Domains.canonical($bid)) ?? ""))]);
  }

  static async features($bid: any): Promise<any> {
let $identity: any; $bid = R.int($bid); 
$identity = (await MerchantData.identity($bid));
return R.m(["orders", (await Commerce.checkout($bid))], ["card", (await Paymob.enabled($bid))], ["whatsapp", (F.trim(R.s(R.at($identity, "whatsapp"))) !== "")], ["analytics", ((await Seo.tagFor($bid)) != null)]);
  }

  static inline($text: any): any {
let $safe: any; $text = R.s($text); 
$safe = F.e($text);
$safe = F.preg_replace("~https?://[^\\s<]+[^\\s<.,،)]~u", "<a href=\"$0\" rel=\"noopener\">$0</a>", $safe);
$safe = F.preg_replace("~(?<![\\w./@-])([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,})~", "<a href=\"mailto:$1\">$1</a>", $safe);
return new HtmlString(F.nl2br($safe, false));
  }

  static kindAt($path: any): any {
let $found: any; if ($path != null) $path = R.s($path); 
$found = F.array_search(F.trim(R.s($path), "/"), StoreLegal.PATHS, true);
return (($found === false) ? null : $found);
  }

  static async latest($bid: any, $kind: any): Promise<any> {
$bid = R.int($bid); $kind = R.s($kind); 
return (await R.call(R.call(R.call(R.call(StoreLegalVersion.query().where("business_id", $bid), "where", ["kind", $kind]), "where", ["version", ">", StoreLegalVersion.DRAFT]), "orderByDesc", ["version"]), "first", []));
  }

  static async links($bid: any, $base: any, $lang: any): Promise<any> {
let $kinds: any, $out: any, $kind: any; $bid = R.int($bid); $base = R.s($base); $lang = R.s($lang); 
$kinds = R.cp(R.call((await R.call(R.call(R.call(StoreLegalVersion.query().where("business_id", $bid), "where", ["version", ">", StoreLegalVersion.DRAFT]), "distinct", []), "pluck", ["kind"])), "all", []));
if (((await StoreLegal.publishedTerms($bid)) != null)) {
$kinds = R.put($kinds, [R.NEXT], R.cp(StoreLegal.TERMS));
}
$out = R.l();
L2: for (const [, v2] of R.each(StoreLegal.KINDS)) {
$kind = v2;
if (F.in_array($kind, R.cp($kinds), true)) {
$out = R.put($out, [R.NEXT], R.m(["key", $kind], ["href", ((F.rtrim($base, "/") + "/") + R.s(R.at(StoreLegal.PATHS, $kind)))], ["label", StoreLegal.title($kind, $lang)]));
}
}
return $out;
  }

  static async published($bid: any, $kind: any): Promise<any> {
$bid = R.int($bid); $kind = R.s($kind); 
return (R.same($kind, StoreLegal.TERMS) ? (await StoreLegal.publishedTerms($bid)) : (await StoreLegal.publishedLegal($bid, $kind)));
  }

  static async publishedLegal($bid: any, $kind: any): Promise<any> {
let $v: any; $bid = R.int($bid); $kind = R.s($kind); 
$v = (await StoreLegal.latest($bid, $kind));
return (($v == null) ? null : R.m(["ar", R.s(R.prop($v, "body_ar"))], ["en", R.s(R.prop($v, "body_en"))], ["version", R.int(R.prop($v, "version"))], ["at", R.prop($v, "created_at")]));
  }

  static async publishedTerms($bid: any): Promise<any> {
let $site: any, $v: any; $bid = R.int($bid); 
$site = (await MarketingSettings.group($bid, "website"));
if (((R.at($site, StoreLegal.TERMS_PUBLIC) ?? "0") !== "1")) {
return null;
}
$v = (await StoreTerms.current($bid));
if ((($v == null) || ((F.trim(R.s(R.prop($v, "body_ar"))) === "") && (F.trim(R.s(R.prop($v, "body_en"))) === "")))) {
return null;
}
return R.m(["ar", R.s(R.prop($v, "body_ar"))], ["en", R.s(R.prop($v, "body_en"))], ["version", R.int(R.prop($v, "version"))], ["at", R.prop($v, "created_at")]);
  }

  static async resolve($text: any, $bid: any, $lang: any, $facts: any = null): Promise<any> {
let $en: any, $base: any, $gap: any, $contact: any, _t1: any, _t2: any, _t3: any, $values: any; $text = R.s($text); $bid = R.int($bid); $lang = R.s($lang); 
$facts ??= (await StoreLegal.facts($bid));
$en = ($lang === "en");
$base = F.rtrim(R.at($facts, "website"), "/");
$gap = (($ar: any, $enLabel: any): any => { $ar = R.s($ar); $enLabel = R.s($enLabel); return (("[" + R.s((R.t($en) ? ("missing: " + R.s($enLabel)) : ("ناقص: " + R.s($ar))))) + "]") });
$contact = F.array_values(F.array_filter(R.l(((R.at($facts, "email") !== "") ? (R.s((R.t($en) ? "Email: " : "البريد الإلكتروني: ")) + R.s(R.at($facts, "email"))) : null), ((R.at($facts, "whatsapp") !== "") ? (R.s((R.t($en) ? "WhatsApp: " : "واتساب: ")) + R.s(R.at($facts, "whatsapp"))) : null), (((R.at($facts, "phone") !== "") && !R.same(R.at($facts, "phone"), R.at($facts, "whatsapp"))) ? (R.s((R.t($en) ? "Phone: " : "الهاتف: ")) + R.s(R.at($facts, "phone"))) : null))));
$values = R.m(["store_name", (R.t(_t1 = R.at($facts, "store_name")) ? _t1 : $gap("اسم المتجر", "store name"))], ["legal_name", (R.t(_t2 = R.at($facts, "legal_name")) ? _t2 : $gap("الاسم القانوني", "legal name"))], ["website", (R.t(_t3 = $base) ? _t3 : $gap("عنوان الموقع", "website address"))], ["contact", (!R.same($contact, R.l()) ? F.implode("\n", $contact) : $gap("وسيلة التواصل", "contact details"))], ["privacy_url", (($base !== "") ? ((R.s($base) + "/") + R.s(R.at(StoreLegal.PATHS, StoreLegal.PRIVACY))) : $gap("عنوان الموقع", "website address"))], ["deletion_url", (($base !== "") ? ((R.s($base) + "/") + R.s(R.at(StoreLegal.PATHS, StoreLegal.DELETION))) : $gap("عنوان الموقع", "website address"))]);
return F.preg_replace_callback("/\\{\\{\\s*([a-z_]+)\\s*\\}\\}/", (($m: any): any => (R.at($values, R.at($m, 1)) ?? R.at($m, 0))), $text);
  }

  static async source($bid: any, $kind: any): Promise<any> {
let $d: any, $existing: any, $from: any; $bid = R.int($bid); $kind = R.s($kind); 
if ((($d = (await StoreLegal.draftRow($bid, $kind))) != null)) {
return R.m(["ar", R.s(R.prop($d, "body_ar"))], ["en", R.s(R.prop($d, "body_en"))], ["from", "draft"]);
}
$existing = (R.same($kind, StoreLegal.TERMS) ? (await StoreTerms.current($bid)) : (await StoreLegal.latest($bid, $kind)));
if ((($existing != null) && ((F.trim(R.s(R.prop($existing, "body_ar"))) !== "") || (F.trim(R.s(R.prop($existing, "body_en"))) !== "")))) {
$from = ((R.same($kind, StoreLegal.TERMS) && ((await StoreLegal.publishedTerms($bid)) == null)) ? "existing" : "published");
return R.m(["ar", R.s(R.prop($existing, "body_ar"))], ["en", R.s(R.prop($existing, "body_en"))], ["from", $from]);
}
return R.m(["ar", (await StoreLegal.template($bid, $kind, "ar"))], ["en", (await StoreLegal.template($bid, $kind, "en"))], ["from", "template"]);
  }

  static async template($bid: any, $kind: any, $lang: any): Promise<any> {
$bid = R.int($bid); $kind = R.s($kind); $lang = R.s($lang); 
return LegalTemplates.for($kind, $lang, (await StoreLegal.features($bid)));
  }

  static title($kind: any, $lang: any): any {
let $en: any, _t1: any; $kind = R.s($kind); $lang = R.s($lang); 
$en = ($lang === "en");
return (_t1 = $kind, (R.same(_t1, StoreLegal.PRIVACY)) ? (R.t($en) ? "Privacy Policy" : "سياسة الخصوصية") : (R.same(_t1, StoreLegal.DELETION)) ? (R.t($en) ? "Data Deletion Instructions" : "تعليمات حذف البيانات") : (R.same(_t1, StoreLegal.TERMS)) ? (R.t($en) ? "Terms of Service" : "شروط الاستخدام") : R.unmatched());
  }
}
R.register(StoreLegal)
