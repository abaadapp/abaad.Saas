// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (WhatsAppBillingSelf): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppBillingFree } from './WhatsAppBillingFree.js'
import { Controller } from './Controller.js'
import { WhatsAppBillingTrials } from './WhatsAppBillingTrials.js'
import { Business } from './Business.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppPrices } from './WhatsAppPrices.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { Activity } from './Activity.js'
import { WhatsAppBillingSelf } from './WhatsAppBillingSelf.js'
import { R, F, Rule } from '../../runtime/index.js'

export class WhatsAppBillingController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\WhatsAppBillingController"
  static sig: Record<string, string[]> = {"read":["*request","#id"],"reopen":["*request","#id"],"retry":["*request","#id"],"estimate":["*request","#id"],"sharedCost":[],"open":["*request"],"close":["*request","@App\\Models\\WhatsAppBillingTrial"],"pass":["*request","@App\\Models\\WhatsAppBillingTrial"],"launch":["*request"],"self":["*request"],"freeStart":["*request"],"relock":["*request"]}

  async close($request: any, $trial: any): Promise<any> {

return (R.t((await WhatsAppBillingTrials.close($trial, R.call($request, "user", [])))) ? this.said(F.__("أُغلقت التجربة — توقف إرسال المتجر الاختباري من رقمه.")) : this.refuse("trial", F.__("التجربة ليست مفتوحة.")));
  }

  async connection($id: any, $request: any = null): Promise<any> {
let $kind: any; $id = R.int($id); 
$kind = (await R.call($request, "input", ["kind"], true));
return (await WhatsAppConnections.forKindOrDefault(R.int(R.prop((await Business.query().findOrFail($id)), "id")), (F.is_string($kind) ? $kind : null)));
  }

  async estimate($request: any, $id: any): Promise<any> {
let $c: any, $e: any; $id = R.int($id); 
$c = (await this.connection($id, $request));
$e = (($c == null) ? null : (await WhatsAppPrices.refresh($c)));
return this.estimated($e);
  }

  estimated($e: any): any {
let _t1: any; 
return (_t1 = (R.at($e, "state") ?? null), (R.same(_t1, null)) ? this.refuse("whatsapp", F.__("لا حساب واتساب يُقرأ تقديره.")) : (_t1 === "failed") ? this.refuse("whatsapp", F.__("لم تُعطِ Meta التقدير الآن (:code) — أعد المحاولة لاحقًا.", R.m(["code", (R.at($e, "code") ?? "—")]))) : (_t1 === "none") ? this.said(F.__("لا رسائل وصلت في هذه المدة."), "info") : (R.same(_t1, WhatsAppPrices.COST_HIDDEN)) ? this.said(R.at(WhatsAppBillingLock.says(WhatsAppBillingLock.COST_HIDDEN), "text"), "warning") : this.said(F.__("قُرئ تقدير Meta — قد يختلف عن الفاتورة.")));
  }

  async launch($request: any): Promise<any> {
let $data: any; 
$data = (await R.call($request, "validate", [R.m(["reason", R.l("required", "string", "min:10", "max:200")], ["acknowledge", R.l("accepted")]), R.l(), R.m(["reason", F.__("السبب")], ["acknowledge", F.__("الإقرار")])]));
return (R.t((await WhatsAppBillingTrials.launchByDecision(R.call($request, "user", []), R.at($data, "reason")))) ? this.said(F.__("أُطلق النقل بقرارك — يُفتح لكلّ التجّار الجدد، وكلّ رقمٍ يبقى مقفلًا حتى تراجع دليل فوترته.")) : this.refuse("reason", F.__("النقل مفتوح أصلًا.")));
  }

  async open($request: any): Promise<any> {
let $data: any, $phones: any, $r: any; 
$data = (await R.call($request, "validate", [R.m(["business_id", R.l("required", "integer", "exists:businesses,id")], ["messages", R.l("required", "integer", "min:1", ("max:" + R.s(WhatsAppBillingTrials.MAX_MESSAGES)))], ["hours", R.l("required", "integer", "min:1", ("max:" + R.s(WhatsAppBillingTrials.MAX_HOURS)))], ["charges_accepted", R.l("accepted")], ["phones", R.l("required", "string", "max:500")]), R.m(["charges_accepted.accepted", F.__("وافق أولًا على الرسوم الفعلية على بطاقة حساب الاختبار.")]), R.m(["business_id", F.__("المتجر")], ["messages", F.__("عدد الرسائل")], ["hours", F.__("المدة بالساعات")], ["phones", F.__("أرقام الاختبار")])]));
$phones = WhatsAppBillingTrials.phones(R.at($data, "phones"));
if (!R.t(R.at($phones, "ok"))) {
return this.refuse("phones", R.at($phones, "message"));
}
$r = (await WhatsAppBillingTrials.open((await Business.query().findOrFail(R.at($data, "business_id"))), R.call($request, "user", []), R.int(R.at($data, "messages")), R.int(R.at($data, "hours")), R.at($phones, "phones")));
return (R.t(R.at($r, "ok")) ? this.said(R.at($r, "message")) : this.refuse(R.at($r, "field"), R.at($r, "message")));
  }

  async pass($request: any, $trial: any): Promise<any> {
let $data: any, $r: any; 
$data = (await R.call($request, "validate", [R.m(["kind", R.l("required", Rule.in(F.array_keys(WhatsAppBillingTrials.PROOF_KINDS)))], ["price_id", R.l("required", "integer")], ["waba_id", R.l("required", "string", "max:40")], ["reference", R.l("required", "string", "min:3", "max:120")], ["abaad_reference", R.l("required", "string", "min:3", "max:120")], ["amount", R.l("nullable", "numeric", "min:0", "max:100000")], ["currency", R.l("nullable", "string", "regex:/^[A-Za-z]{3}$/", "required_with:amount")], ["merchant_checked", R.l("accepted")], ["abaad_checked", R.l("accepted")]), R.m(["merchant_checked.accepted", F.__("أقرّ أنك رأيت الرسم على حساب التاجر.")], ["abaad_checked.accepted", F.__("أقرّ أنك راجعت حساب أبعاد ولم يظهر فيه الرسم.")]), R.m(["kind", F.__("نوع الدليل")], ["price_id", F.__("الرسالة")], ["waba_id", F.__("معرّف الحساب")], ["reference", F.__("مرجع الدليل")], ["abaad_reference", F.__("مرجع مراجعة حساب أبعاد")], ["amount", F.__("المبلغ")], ["currency", F.__("العملة")])]));
$r = (await WhatsAppBillingTrials.pass($trial, R.call($request, "user", []), $data));
return (R.t(R.at($r, "ok")) ? this.said(R.at($r, "message")) : this.refuse(R.at($r, "field"), R.at($r, "message")));
  }

  async read($request: any, $id: any): Promise<any> {
let $c: any, $row: any; $id = R.int($id); 
$c = (await this.connection($id, $request));
if (!R.t(WhatsAppBillingLock.reviewable($c))) {
return this.refuse("whatsapp", F.__("لا وصلة مكتملة لهذا المتجر بعد."));
}
$row = (await WhatsAppBillingLock.read($c, true));
return this.said(F.__("جهة الرسوم: :state", R.m(["state", WhatsAppBillingLock.label(R.prop($row, "state"))])), (R.same(R.prop($row, "state"), WhatsAppBillingLock.PROVEN) ? "success" : "info"));
  }

  refuse($field: any, $msg: any): any {
$field = R.s($field); $msg = R.s($msg); 
return R.call(F.back(), "withErrors", [R.m([$field, $msg])]);
  }

  async relock($request: any): Promise<any> {
let $why: any; 
$why = R.at((await R.call($request, "validate", [R.m(["reason", R.l("required", "string", "min:3", "max:200")]), R.l(), R.m(["reason", F.__("السبب")])])), "reason");
return (R.t((await WhatsAppBillingTrials.relock(R.call($request, "user", []), $why))) ? this.said(F.__("أُعيد القفل — يعود التجّار الجدد إلى تطبيقاتهم. ما ثبت لمتجر يبقى.")) : this.refuse("reason", F.__("النقل مقفل أصلًا.")));
  }

  async reopen($request: any, $id: any): Promise<any> {
let $why: any, $c: any; $id = R.int($id); 
$why = R.at((await R.call($request, "validate", [R.m(["reason", R.l("required", "string", "min:3", "max:200")]), R.l(), R.m(["reason", F.__("السبب")])])), "reason");
$c = (await this.connection($id, $request));
if ((($c == null) || !R.t((await WhatsAppBillingLock.reopen($c, R.call($request, "user", []), $why))))) {
return this.refuse("reason", F.__("لا شيء يُعاد فتحه لهذا المتجر."));
}
return this.said((R.t((await WhatsAppBillingLock.applies($c))) ? F.__("يلزم إعادة التحقق — توقف إرسال هذا المتجر من رقمه حتى يُراجع دليل جديد.") : F.__("يلزم إعادة التحقق — وهذا الربط من قبل القفل فلم يتوقف إرساله.")));
  }

  async retry($request: any, $id: any): Promise<any> {
let $c: any, $r: any; $id = R.int($id); 
$c = (await this.connection($id, $request));
$r = (($c == null) ? R.m(["ok", false], ["message", F.__("لا وصلة مكتملة لهذا المتجر بعد.")]) : (await WhatsAppBillingLock.retry($c, R.call($request, "user", []))));
return (R.t(R.at($r, "ok")) ? this.said(R.at($r, "message")) : this.refuse("whatsapp", R.at($r, "message")));
  }

  async freeStart($request: any): Promise<any> {
const $on = R.t(R.at((await R.call($request, "validate", [R.m(["enabled", R.l("required", "boolean")])])), "enabled"));
(await WhatsAppBillingFree.set($on));
return this.said(($on ? F.__("فُتحت البداية المجانية — يرد التاجر على عملائه بلا بطاقة حتى حدّها الشهري.") : F.__("أُقفلت البداية المجانية. من ليست له بطاقة يتوقف ردّه.")));
  }

  async self($request: any): Promise<any> {
const $on = R.t(R.at((await R.call($request, "validate", [R.m(["enabled", R.l("required", "boolean")])])), "enabled")), $r = (await WhatsAppBillingSelf.set($on));
if (!R.t(R.at($r, "ok"))) return this.refuse("self", R.at($r, "message"));
return this.said(($on ? F.__("صار التاجر يكمل وحده بعد إضافة بطاقته.") : F.__("عادت مراجعة الفوترة إلى فريق أبعاد. الأرقام العاملة لا تتغيّر.")));
  }

  said($msg: any, $type: any = "success"): any {
$msg = R.s($msg); $type = R.s($type); 
return R.call(F.back(), "with", ["toast", R.m(["msg", $msg], ["type", $type])]);
  }

  async sharedCost(): Promise<any> {
let $e: any; 
$e = (await WhatsAppPrices.refreshShared());
if (($e != null)) {
(await Activity.log("settings", ("واتساب — قراءة تقدير Meta لكلفة رقم أبعاد المشترك: " + R.s(R.at($e, "state")))));
}
return this.estimated($e);
  }
}
R.register(WhatsAppBillingController)
