// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, Storage, Crypt } from '../../runtime/index.js'

export class SignupDocuments {
  static fqcn = "App\\Support\\Signup\\SignupDocuments"
  static get PDF_ARCHIVED(): any { return R.once(this, 'PDF_ARCHIVED', () => "archived") }

  static async archived($doc: any): Promise<any> {
let $bytes: any; 
if (((!R.same(R.prop($doc, "pdf_status"), SignupDocuments.PDF_ARCHIVED) || !R.t(R.prop($doc, "pdf_path"))) || !R.t((await R.call(Storage.disk("local"), "exists", [R.prop($doc, "pdf_path")]))))) {
return null;
}
$bytes = R.s((await R.call(Storage.disk("local"), "get", [R.prop($doc, "pdf_path")])));
return (((R.prop($doc, "pdf_sha256") != null) && R.t(F.hash_equals(R.prop($doc, "pdf_sha256"), F.hash("sha256", $bytes)))) ? $bytes : null);
  }

  static languageOf($doc: any): any {
let $snap: any, $labels: any; 
$snap = R.arr(R.prop($doc, "snapshot"));
if (F.in_array((R.at($snap, "language") ?? null), R.l("ar", "en"), true)) {
return R.at($snap, "language");
}
$labels = F.implode(" ", F.array_map((($l: any): any => R.s((F.is_array($l) ? (R.at($l, "label") ?? "") : ""))), R.arr((R.at(R.at($snap, "quote"), "limits") ?? R.l()))));
return (((F.trim($labels) !== "") && !R.t(F.preg_match("/\\p{Arabic}/u", $labels))) ? "en" : "ar");
  }

  static open($doc: any): any {

return (((R.prop($doc, "token_revoked_at") == null) && R.t(R.call(R.prop($doc, "token_expires_at"), "isFuture", []))) && (R.prop($doc, "status") === "issued"));
  }

  static url($doc: any): any {

if (!R.t(SignupDocuments.open($doc))) {
return null;
}
return F.route("signup-quote.show", R.m(["token", Crypt.decryptString(R.prop($doc, "token_enc"))]));
  }
}
R.register(SignupDocuments)
