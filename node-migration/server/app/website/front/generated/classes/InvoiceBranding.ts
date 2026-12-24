// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { Business } from './Business.js'
import { R, F, DB, Storage } from '../../runtime/index.js'

export class InvoiceBranding {
  static fqcn = "App\\Support\\InvoiceBranding"
  static get NAME(): any { return R.once(this, 'NAME', () => "invoice_display_name") }
  static get INLINE_MAX(): any { return R.once(this, 'INLINE_MAX', () => 2097152) }

  static async logo($businessId: any): Promise<any> {
let $raw: any, $disk: any, _t1: any; $businessId = R.int($businessId); 
$raw = (await R.call(R.call(DB.table("businesses"), "where", ["id", $businessId]), "value", ["logo"]));
$raw = (F.is_string($raw) ? F.trim($raw) : "");
if (($raw === "")) {
return null;
}
if ((F.str_starts_with($raw, "http") || F.str_starts_with($raw, "data:"))) {
return $raw;
}
$disk = Storage.disk("public");
try {
if ((R.t((await R.call($disk, "exists", [$raw]))) && (R.cmp(R.call($disk, "size", [$raw]), InvoiceBranding.INLINE_MAX) <= 0))) {
return ((("data:" + R.s((R.t(_t1 = R.call($disk, "mimeType", [$raw])) ? _t1 : "image/png"))) + ";base64,") + R.s(F.base64_encode((await R.call($disk, "get", [$raw])))));
}
} catch (err: any) {
R.fatal(err);
{

}
}
return F.url(R.call($disk, "url", [$raw]));
  }

  static async name($businessId: any): Promise<any> {
let $display: any; $businessId = R.int($businessId); 
$display = F.trim(R.s((await R.call(R.call(Setting.query().where("business_id", $businessId), "where", ["key", InvoiceBranding.NAME]), "value", ["value"]))));
if (($display !== "")) {
return $display;
}
return F.trim(R.s(((await R.call(Business.query().whereKey($businessId), "value", ["name"])) ?? "")));
  }
}
R.register(InvoiceBranding)
