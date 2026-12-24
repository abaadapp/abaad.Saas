// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Digits } from './Digits.js'
import { Paper } from './Paper.js'
import { Snapshot } from './Snapshot.js'
import { Version } from './Version.js'
import { DocumentPaper } from './DocumentPaper.js'
import { PaperSize } from './PaperSize.js'
import { Branding } from './Branding.js'
import { InvoiceBranding } from './InvoiceBranding.js'
import { Money } from './Money.js'
import { Business } from './Business.js'
import { Domains } from './Domains.js'
import { R, F } from '../../runtime/index.js'

export class DocumentRenderer {
  static fqcn = "App\\Support\\DocumentRenderer"

  static async html($view: any): Promise<any> {

return R.s(Digits.western((await R.call($view, "render", []))));
  }

  static async legacy($businessId: any, $values: any): Promise<any> {
let $out: any, $field: any, $value: any; $businessId = R.int($businessId); 
$out = R.l();
L1: for (const [k1, v1] of R.each($values)) {
$field = k1;
$value = v1;
$out = R.put($out, [(($field === "paper") ? "paper" : ("tpl_" + R.s($field)))], R.cp($value));
}
$out = R.put($out, ["vat_number"], R.cp((await Paper.vatNumber($businessId))));
return $out;
  }

  static async saleSheet($businessId: any, $order: any, $values: any, $extra: any = R.l()): Promise<any> {
let $scale: any, $snapshot: any, $seller: any; $businessId = R.int($businessId); 
$values = DocumentRenderer.speak($values);
$scale = DocumentRenderer.scale(R.s(R.at($values, "font")));
$snapshot = (await Snapshot.of($order, $businessId));
return (await DocumentRenderer.html(F.view((R.s(Version.views((R.at($extra, "version") ?? null))) + ".sale"), R.m(["doc", (await DocumentPaper.forSale($order, R.m(["customerTax", (R.at($extra, "customerTax") ?? null)])))], ["tpl", $values], ["paper", (R.at($extra, "paper") ?? (R.at($values, "paper") ?? PaperSize.A4))], ["tokens", (await Branding.tokens($businessId, $scale))], ["coverImage", (await Branding.cover($businessId))], ["business", (!R.same(($seller = Snapshot.seller($snapshot)), R.l()) ? R.add($seller, R.m(["logo", R.s(((await InvoiceBranding.logo($businessId)) ?? ""))])) : (await DocumentPaper.business($businessId)))], ["headerNote", F.trim(R.s((R.at($values, "header") ?? "")))], ["scale", $scale], ["vatNumber", (R.t(Snapshot.stamped($order)) ? Snapshot.vat($snapshot) : (await Paper.vatNumber($businessId)))], ["crNumber", (R.t(Snapshot.stamped($order)) ? Snapshot.cr($snapshot) : (await Paper.crNumber($businessId)))], ["qr", (R.at($extra, "qr") ?? null)], ["paperUrl", (R.at($extra, "paperUrl") ?? "")], ["googleReview", (R.at($extra, "googleReview") ?? null)], ["taxInvoice", R.t((R.at($extra, "taxInvoice") ?? false))], ["generatedAt", (R.at($extra, "generatedAt") ?? null)]))));
  }

  static async saleStrip($businessId: any, $order: any, $values: any, $width: any, $extra: any = R.l()): Promise<any> {
let $snapshot: any, _t1: any; $businessId = R.int($businessId); $width = R.int($width); 
$values = DocumentRenderer.speak($values);
$snapshot = (await Snapshot.of($order, $businessId));
return (await DocumentRenderer.html(F.view((R.s(Version.views((R.at($extra, "version") ?? null))) + ".thermal"), R.m(["order", $order], ["currency", (R.t(_t1 = Snapshot.currency($snapshot)) ? _t1 : (await Money.of($businessId)))], ["seller", Snapshot.seller($snapshot)], ["logo", (await InvoiceBranding.logo($businessId))], ["paper", ((R.cmp($width, 60) <= 0) ? PaperSize.T58 : PaperSize.T80)], ["tpl", (await DocumentRenderer.legacy($businessId, $values))], ["tokens", (await Branding.tokens($businessId, DocumentRenderer.scale(R.s(R.at($values, "font")))))], ["width", $width], ["qr", (R.at($extra, "qr") ?? null)], ["paperUrl", (R.at($extra, "paperUrl") ?? "")], ["customerTax", (R.at($extra, "customerTax") ?? null)], ["googleReview", (R.at($extra, "googleReview") ?? null)], ["website", (R.t((R.at($values, "show_website") ?? false)) ? (await DocumentRenderer.website($businessId)) : "")]))));
  }

  static scale($font: any): any {
let _t1: any; $font = R.s($font); 
return (_t1 = $font, (_t1 === "صغير") ? 0.9 : (_t1 === "كبير") ? 1.14 : 1);
  }

  static speak($values: any): any {
let $header: any, $footer: any; $values = R.cp($values); 
if ((R.call(F.app(), "getLocale", []) !== "en")) {
return $values;
}
$header = F.trim(R.s((R.at($values, "header_en") ?? "")));
$footer = F.trim(R.s((R.at($values, "footer_en") ?? "")));
if (($header !== "")) {
$values = R.put($values, ["header"], R.cp($header));
}
if (($footer !== "")) {
$values = R.put($values, ["footer"], R.cp($footer));
}
return $values;
  }

  static async website($businessId: any): Promise<any> {
let $url: any; $businessId = R.int($businessId); 
$url = (await Domains.canonical($businessId, (await R.call(Business.query().whereKey($businessId), "value", ["site_slug"]))));
return (R.t($url) ? F.rtrim(R.s(F.preg_replace("#^https?://#", "", $url)), "/") : "");
  }
}
R.register(DocumentRenderer)
