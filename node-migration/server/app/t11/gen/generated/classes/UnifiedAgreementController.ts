// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Business } from './Business.js'
import { AddonOrder } from './AddonOrder.js'
import { UnifiedAgreement } from './UnifiedAgreement.js'
import { SignupRequest } from './SignupRequest.js'
import { PlatformDocument } from './PlatformDocument.js'
import { R, F, ValidationException } from '../../runtime/index.js'

export class UnifiedAgreementController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\UnifiedAgreementController"
  static sig: Record<string, string[]> = {"show":["#id"],"issue":["*request","#id"],"link":["*request","#id"],"relink":["*request","#id"],"addendum":["*request","#business"]}

  async addendum($request: any, $business: any): Promise<any> {
let $data: any, $shop: any, $orders: any, $doc: any, $e: any; $business = R.int($business); 
$data = (await R.call($request, "validate", [R.m(["order_ids", R.l("nullable", "array", "max:50")], ["order_ids.*", R.l("integer")])]));
$shop = (await Business.query().findOrFail($business));
$orders = (await R.call(R.call(R.call(AddonOrder.query().where("business_id", R.prop($shop, "id")), "whereIn", ["status", R.l("requested", "invoiced")]), "when", [!!R.t(R.at($data, "order_ids")), (($q: any): any => R.call($q, "whereIn", ["id", R.at($data, "order_ids")]))]), "get", []));
if (R.t(R.call($orders, "isEmpty", []))) {
R.raise(ValidationException.withMessages(R.m(["agreement", F.__("لا طلبات إضافاتٍ للملحق.")])));
}
try {
$doc = (await UnifiedAgreement.addendum($shop, R.call($orders, "all", []), R.call($request, "user", [])));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
$e = err;
R.raise(ValidationException.withMessages(R.m(["agreement", R.call($e, "getMessage", [])])));
} else throw err
}
return this.done($request, $doc, F.__("أُصدر الملحق — انسخ رابط التوقيع وأرسله للعميل"));
  }

  done($request: any, $doc: any, $msg: any): any {
let $url: any; $msg = R.s($msg); 
$url = (R.t(R.prop($doc, "plainToken")) ? F.route("documents.sign", R.prop($doc, "plainToken")) : null);
return (R.t(R.call($request, "expectsJson", [])) ? R.call(F.response(), "json", [R.m(["id", R.prop($doc, "id")], ["number", R.prop($doc, "number")], ["kind", R.prop($doc, "kind")], ["status", R.call($doc, "state", [])], ["sign_url", $url], ["show_url", F.route("super-admin.documents.show", R.prop($doc, "id"))]), (R.t($url) ? 201 : 200)]) : R.call(R.call(F.back(), "with", ["agreement_link", $url]), "with", ["toast", R.m(["msg", $msg], ["type", "success"])]));
  }

  async issue($request: any, $id: any): Promise<any> {
let $data: any, $signup: any, $doc: any, $agreement: any, $e: any; $id = R.int($id); 
$data = (await R.call($request, "validate", [R.m(["name", R.l("nullable", "string", "max:190")], ["phone", R.l("nullable", "string", "max:40")], ["email", R.l("nullable", "string", "max:190")])]));
$signup = (await SignupRequest.query().findOrFail($id));
$doc = (await R.call($signup, "currentDocument", []));
if (!R.t($doc)) {
R.raise(ValidationException.withMessages(R.m(["agreement", F.__("لم تصدر وثيقةٌ مبدئيّةٌ لهذا الطلب بعد.")])));
}
try {
$agreement = (await UnifiedAgreement.issue($doc, R.call($request, "user", []), $data));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
$e = err;
R.raise(ValidationException.withMessages(R.m(["agreement", R.call($e, "getMessage", [])])));
} else throw err
}
return this.done($request, $agreement, F.__("أُصدرت الاتفاقية الموحّدة — انسخ رابط التوقيع وأرسله للعميل"));
  }

  async link($request: any, $id: any): Promise<any> {
let $agreement: any, $url: any; $id = R.int($id); 
$agreement = (await R.call(R.call(R.call(R.call(PlatformDocument.query().where("signup_request_id", $id), "where", ["kind", PlatformDocument.KIND_AGREEMENT]), "where", ["status", PlatformDocument.SENT]), "latest", ["id"]), "first", []));
if ((!R.t($agreement) || R.t((await UnifiedAgreement.cancelIfSuperseded($agreement))))) {
R.raise(ValidationException.withMessages(R.m(["agreement", F.__("لا اتفاقيةَ قائمةً بانتظار التوقيع — أصدر اتفاقيةً جديدة.")])));
}
$url = (await UnifiedAgreement.reissueLink($agreement));
return (R.t(R.call($request, "expectsJson", [])) ? R.call(F.response(), "json", [R.m(["sign_url", $url], ["agreement", (await UnifiedAgreement.forRequest((await SignupRequest.query().findOrFail($id))))])]) : R.call(R.call(F.back(), "with", ["agreement_link", $url]), "with", ["toast", R.m(["msg", F.__("جُدِّد الرابط — الرابط السابق لم يعد يعمل")], ["type", "success"])]));
  }

  async relink($request: any, $id: any): Promise<any> {
let $doc: any; void $request; $id = R.int($id); 
$doc = (await R.call(PlatformDocument.query().whereNotNull("kind"), "findOrFail", [$id]));
if ((!R.same(R.prop($doc, "status"), PlatformDocument.SENT) || R.t((await UnifiedAgreement.cancelIfSuperseded($doc))))) {
R.raise(ValidationException.withMessages(R.m(["agreement", F.__("لا اتفاقيةَ قائمةً بانتظار التوقيع — أصدر اتفاقيةً جديدة.")])));
}
return R.call(R.call(F.back(), "with", ["agreement_link", (await UnifiedAgreement.reissueLink($doc))]), "with", ["toast", R.m(["msg", F.__("جُدِّد الرابط — الرابط السابق لم يعد يعمل")], ["type", "success"])]);
  }

  async show($id: any): Promise<any> {
let $request: any, $doc: any; $id = R.int($id); 
$request = (await SignupRequest.query().findOrFail($id));
$doc = (await R.call($request, "currentDocument", []));
return R.call(F.response(), "json", [R.m(["agreement", (await UnifiedAgreement.forRequest($request))], ["blockers", (R.t($doc) ? (await UnifiedAgreement.blockers($doc)) : R.l(F.__("لم تصدر وثيقةٌ مبدئيّةٌ لهذا الطلب بعد.")))], ["services", (R.t($doc) ? (await UnifiedAgreement.services(R.arr(R.prop($doc, "snapshot")))) : R.l())], ["preview_html", (R.t($doc) ? (await R.call(F.view("agreements.sections", R.m(["sections", (await UnifiedAgreement.compose($doc))])), "render", [])) : null)])]);
  }
}
R.register(UnifiedAgreementController)
