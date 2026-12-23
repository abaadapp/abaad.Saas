// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { StoreLegal } from './StoreLegal.js'
import { Business } from './Business.js'
import { StorefrontController } from './StorefrontController.js'
import { R, F } from '../../runtime/index.js'

export class LegalPagesController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\Website\\LegalPagesController"
  static sig: Record<string, string[]> = {"index":[],"saveFacts":["*request"],"saveDraft":["*request","kind"],"publish":["*request","kind"],"restore":["kind"],"preview":["*request","kind"]}

  bid(): any {
let $bid: any; 
$bid = R.int((R.prop(R.call(F.auth(), "user", []), "business_id") ?? 0));
F.abort_if((R.cmp($bid, 0) <= 0), 403, F.__("حسابك غير مرتبطٍ بنشاط — راجع مدير النظام"));
return $bid;
  }

  known($kind: any): any {
$kind = R.s($kind); 
F.abort_unless(F.in_array($kind, StoreLegal.KINDS, true), 404);
  }

  async preview($request: any, $kind: any): Promise<any> {
let $bid: any, $lang: any, $source: any, $text: any, $resolved: any; $kind = R.s($kind); 
this.known($kind);
$bid = (await this.bid());
$lang = ((R.call($request, "input", ["lang"]) === "en") ? "en" : "ar");
$source = (await StoreLegal.source($bid, $kind));
$text = (R.t(R.call($request, "has", ["body"])) ? StoreLegal.clean(R.s(R.call($request, "input", ["body"]))) : (($lang === "en") ? R.at($source, "en") : R.at($source, "ar")));
$resolved = (await StoreLegal.resolve(F.mb_substr($text, 0, StoreLegal.MAX), $bid, $lang));
return (await StorefrontController.legalView((await Business.query().findOrFail($bid)), $kind, $lang, R.m(["ar", $resolved], ["en", $resolved], ["version", 0], ["at", null]), "", true));
  }
}
R.register(LegalPagesController)
