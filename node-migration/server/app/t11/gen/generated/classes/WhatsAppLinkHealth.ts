// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { WhatsAppSender } from './WhatsAppSender.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppLinkCheck } from './WhatsAppLinkCheck.js'
import { WhatsAppLink } from './WhatsAppLink.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppLinkHealth {
  static fqcn = "App\\Support\\WhatsAppLinkHealth"
  static get UNHEARD(): any { return R.once(this, 'UNHEARD', () => R.m(["last_webhook_at", null], ["last_status_at", null], ["last_inbound_at", null], ["last_inbound_saved_at", null], ["inbound_problem", null], ["inbound_problem_at", null])) }
  static get HEALTHY(): any { return R.once(this, 'HEALTHY', () => R.l(WhatsAppLinkHealth.READY, WhatsAppLinkHealth.STATUSES, WhatsAppLinkHealth.INBOUND)) }
  static get READY(): any { return R.once(this, 'READY', () => "ready") }
  static get STATUSES(): any { return R.once(this, 'STATUSES', () => "status_received") }
  static get INBOUND(): any { return R.once(this, 'INBOUND', () => "inbound_received") }
  static get AWAITING(): any { return R.once(this, 'AWAITING', () => "awaiting_authorization") }
  static get WRONG_APP(): any { return R.once(this, 'WRONG_APP', () => "wrong_app") }
  static get INCOMPLETE(): any { return R.once(this, 'INCOMPLETE', () => "incomplete_authorization") }
  static get CONNECTED(): any { return R.once(this, 'CONNECTED', () => "number_connected") }
  static get WEBHOOK_INCOMPLETE(): any { return R.once(this, 'WEBHOOK_INCOMPLETE', () => "webhook_incomplete") }
  static get ROUTED_AWAY(): any { return R.once(this, 'ROUTED_AWAY', () => "routing_elsewhere") }
  static get SUBSCRIBED(): any { return R.once(this, 'SUBSCRIBED', () => "app_subscribed") }
  static get INBOUND_REFUSED(): any { return R.once(this, 'INBOUND_REFUSED', () => "inbound_refused") }
  static get REPAIR(): any { return R.once(this, 'REPAIR', () => "needs_repair") }

  static async fleet(): Promise<any> {

return R.call((await R.call((await WhatsAppConnections.ownNumbers()), "map", [(async ($c: any) => R.m(["business_id", R.int(R.prop($c, "business_id"))], ["business", R.s(R.prop((await R.prop($c, "business")), "name"))], ["phone", R.prop($c, "display_phone_number")], ["inbox", (await WhatsAppInbox.available((await R.prop($c, "business"))))], ["health", (await WhatsAppLinkHealth.view($c))], ["sender", (R.t((await R.prop($c, "business"))) ? (await WhatsAppSender.brief((await R.prop($c, "business")), $c)) : null)], ["billing", (await WhatsAppBillingLock.brief($c))]))])), "all", []);
  }

  static hint($state: any, $c: any): any {
let _t1: any, _t2: any, _t3: any, $hint: any; $state = R.s($state); 
$hint = (_t1 = $state, (R.same(_t1, WhatsAppLinkHealth.AWAITING)) ? F.__("لم يكتمل ربطُ رقمٍ بعد.") : (R.same(_t1, WhatsAppLinkHealth.WRONG_APP)) ? F.__("رمزُ هذا الربط صادرٌ من تطبيقٍ غير Abaad Messaging، فرسائلُ الزبائن لا تصل أبعاد. الرقمُ ما زال يُرسل، ولن يُستبدل ربطُه تلقائيًّا. الإصلاح: يضغط صاحبُ المتجر «إعادة تفويض واتساب» ويختار حسابه ورقمه نفسيهما — ويبقى الربطُ الحاليّ كما هو حتى يثبت الجديد.") : (R.same(_t1, WhatsAppLinkHealth.INCOMPLETE)) ? WhatsAppLinkCheck.say(R.s(R.prop($c, "link_problem"))) : (R.same(_t1, WhatsAppLinkHealth.CONNECTED)) ? F.__("الرقمُ يُرسل، ولم يُتحقَّق بعدُ من تطبيق أبعاد ولا من اشتراك الإشعارات — اضغط «فحص الربط».") : (R.same(_t1, WhatsAppLinkHealth.WEBHOOK_INCOMPLETE)) ? (_t2 = R.prop($c, "webhook_state"), (R.same(_t2, WhatsAppLinkCheck.OVERRIDE)) ? F.__("تطبيقُ أبعاد مشترك، لكنّ إشعاراتِ هذا الحساب موجَّهةٌ إلى عنوانٍ بديلٍ لا إلى أبعاد.") : F.__("تطبيقُ أبعاد ليس مشتركًا في إشعارات هذا الحساب — الرسائلُ الواردة لا تصل. أعد الربط.")) : (R.same(_t1, WhatsAppLinkHealth.ROUTED_AWAY)) ? F.__("تطبيقُ أبعاد مشترك، لكنّ إعداد «توجيه المحادثات» (Conversation Routing) عند ميتا يُسلّم رسائلَ الزبائن لمستجيبٍ آخر على هذا الرقم، فلا تصل أبعاد. يضبطه صاحبُ حساب واتساب من Meta Business Suite بجعل أبعاد المستجيبَ الأساسيَّ لنقطة «الخدمة» — ولا يُضبط من أبعاد.") : (R.same(_t1, WhatsAppLinkHealth.SUBSCRIBED)) ? F.__("تطبيقُ أبعاد مشتركٌ في الإشعارات، لكنّ صندوق محادثات واتساب غير متاحٍ لهذا المتجر — باقتُه لا تشمل واتساب أو واتساب مطفأ لحسابه — فرسائلُ الزبائن تصل ولا تُحفظ.") : (R.same(_t1, WhatsAppLinkHealth.READY)) ? F.__("تطبيقُ أبعاد مشتركٌ في الإشعارات وصندوقُ المحادثات مفتوح، ولم يصل شيءٌ بعد. يثبت الاستقبال بأوّل رسالةٍ يكتبها زبون.") : (R.same(_t1, WhatsAppLinkHealth.STATUSES)) ? F.__("وصلت حالاتُ تسليمٍ لما أرسله المتجر، ولم تصل رسالةُ زبونٍ بعد — حالةُ التسليم وحدها لا تُثبت أنّ رسائل الزبائن تصل.") : (R.same(_t1, WhatsAppLinkHealth.INBOUND)) ? F.__("آخرُ رسالة عميل حُفظت في المحادثات: :at", R.m(["at", R.call(F.optional(R.prop($c, "last_inbound_saved_at")), "format", ["Y-m-d H:i"])])) : (R.same(_t1, WhatsAppLinkHealth.INBOUND_REFUSED)) ? (F.filled(R.prop($c, "inbound_problem")) ? F.__("وصلت رسالةُ زبونٍ إلى رقم المتجر ولم تُحفظ في المحادثات: :why", R.m(["why", WhatsAppInbox.refusal(R.s(R.prop($c, "inbound_problem")))])) : F.__("وصلت رسالةُ زبونٍ إلى رقم المتجر ولم يثبت حفظُها في المحادثات.")) : R.s((R.t(_t3 = R.prop($c, "last_error_message")) ? _t3 : F.__("أعد الربط أو اختبر الاتصال."))));
if ((F.filled(R.prop($c, "inbound_problem")) && !R.same($state, WhatsAppLinkHealth.INBOUND_REFUSED))) {
$hint = R.s($hint) + (" " + R.s(F.__("آخرُ رسالةٍ وصلت لم تُحفظ: :why", R.m(["why", WhatsAppInbox.refusal(R.s(R.prop($c, "inbound_problem")))]))));
}
return $hint;
  }

  static label($state: any): any {
let _t1: any; $state = R.s($state); 
return (_t1 = $state, (R.same(_t1, WhatsAppLinkHealth.AWAITING)) ? F.__("بانتظار التفويض") : (R.same(_t1, WhatsAppLinkHealth.WRONG_APP)) ? F.__("يحتاج إعادة تفويض عبر تطبيق أبعاد") : (R.same(_t1, WhatsAppLinkHealth.INCOMPLETE)) ? F.__("تفويض أو صلاحيات غير مكتملة") : (R.same(_t1, WhatsAppLinkHealth.CONNECTED)) ? F.__("الرقم متصل للإرسال فقط") : (R.same(_t1, WhatsAppLinkHealth.WEBHOOK_INCOMPLETE)) ? F.__("اشتراك Webhook غير مكتمل") : (R.same(_t1, WhatsAppLinkHealth.ROUTED_AWAY)) ? F.__("توجيه المحادثات عند ميتا لا يمرّ بأبعاد") : (R.same(_t1, WhatsAppLinkHealth.SUBSCRIBED)) ? F.__("تطبيق أبعاد مشترك في Webhook") : (R.same(_t1, WhatsAppLinkHealth.READY)) ? F.__("جاهز نظريًا لاستقبال الرسائل") : (R.same(_t1, WhatsAppLinkHealth.STATUSES)) ? F.__("تم استقبال Webhook لحالة تسليم") : (R.same(_t1, WhatsAppLinkHealth.INBOUND)) ? F.__("تم استقبال رسالة عميل فعلية") : (R.same(_t1, WhatsAppLinkHealth.INBOUND_REFUSED)) ? F.__("وصلت رسالة عميل ولم تُحفظ") : F.__("يحتاج إصلاحًا"));
  }

  static async state($c: any): Promise<any> {
let $link: any, $lost: any, $routedAway: any; 
$link = (await WhatsAppLink.state($c));
if ((R.same($link, WhatsAppLink.DISCONNECTED) || R.same($link, WhatsAppLink.CONNECTING))) {
return WhatsAppLinkHealth.AWAITING;
}
if (((F.in_array($link, R.l(WhatsAppLink.EXPIRED, WhatsAppLink.ERROR), true) || R.same(R.prop($c, "status"), WhatsAppConnection.REVOKED)) || R.same(R.prop($c, "link_problem"), WhatsAppLinkCheck.INVALID_TOKEN))) {
return WhatsAppLinkHealth.REPAIR;
}
if ((R.same(R.prop($c, "link_problem"), WhatsAppLinkCheck.WRONG_APP) || (F.filled(R.prop($c, "token_app_id")) && !R.same(R.prop($c, "token_app_id"), R.at(WhatsAppLinkCheck.expectedApp($c), "id"))))) {
return WhatsAppLinkHealth.WRONG_APP;
}
if (F.in_array(R.prop($c, "link_problem"), WhatsAppLinkCheck.INCOMPLETE, true)) {
return WhatsAppLinkHealth.INCOMPLETE;
}
$lost = (F.in_array(R.prop($c, "webhook_state"), R.l(WhatsAppLinkCheck.NOT_SUBSCRIBED, WhatsAppLinkCheck.OVERRIDE), true) && ((R.prop($c, "last_webhook_at") == null) || ((R.prop($c, "webhook_checked_at") != null) && R.t(R.call(R.prop($c, "webhook_checked_at"), "gt", [R.prop($c, "last_webhook_at")])))));
$routedAway = (R.same(R.prop($c, "routing_state"), WhatsAppLinkCheck.ROUTING_ELSEWHERE) && ((R.prop($c, "last_inbound_saved_at") == null) || ((R.prop($c, "webhook_checked_at") != null) && R.t(R.call(R.prop($c, "webhook_checked_at"), "gt", [R.prop($c, "last_inbound_saved_at")])))));
return ((R.t($lost)) ? WhatsAppLinkHealth.WEBHOOK_INCOMPLETE : (R.t($routedAway)) ? WhatsAppLinkHealth.ROUTED_AWAY : (F.filled(R.prop($c, "inbound_problem"))) ? WhatsAppLinkHealth.INBOUND_REFUSED : ((R.prop($c, "last_inbound_saved_at") != null)) ? WhatsAppLinkHealth.INBOUND : ((R.prop($c, "last_inbound_at") != null)) ? WhatsAppLinkHealth.INBOUND_REFUSED : (((R.prop($c, "last_status_at") != null) || (R.prop($c, "last_webhook_at") != null))) ? WhatsAppLinkHealth.STATUSES : (R.same(R.prop($c, "webhook_state"), WhatsAppLinkCheck.SUBSCRIBED)) ? (R.t((await WhatsAppInbox.available((await R.prop($c, "business"))))) ? WhatsAppLinkHealth.READY : WhatsAppLinkHealth.SUBSCRIBED) : ((R.prop($c, "token_verified_at") != null)) ? WhatsAppLinkHealth.WEBHOOK_INCOMPLETE : WhatsAppLinkHealth.CONNECTED);
  }

  static tone($state: any): any {
let _t1: any; $state = R.s($state); 
return (_t1 = $state, (R.same(_t1, WhatsAppLinkHealth.INBOUND)) ? "success" : (R.same(_t1, WhatsAppLinkHealth.READY) || R.same(_t1, WhatsAppLinkHealth.STATUSES) || R.same(_t1, WhatsAppLinkHealth.SUBSCRIBED) || R.same(_t1, WhatsAppLinkHealth.CONNECTED)) ? "info" : (R.same(_t1, WhatsAppLinkHealth.AWAITING)) ? "neutral" : "danger");
  }

  static async view($c: any): Promise<any> {
let $state: any; 
$state = (await WhatsAppLinkHealth.state($c));
return R.m(["key", $state], ["label", WhatsAppLinkHealth.label($state)], ["hint", WhatsAppLinkHealth.hint($state, $c)], ["tone", WhatsAppLinkHealth.tone($state)], ["checked_at", R.call(F.optional((R.prop($c, "webhook_checked_at") ?? R.prop($c, "token_verified_at"))), "format", ["Y-m-d H:i"])], ["last_status_at", R.call(F.optional((R.prop($c, "last_status_at") ?? R.prop($c, "last_webhook_at"))), "format", ["Y-m-d H:i"])], ["last_inbound_at", R.call(F.optional(R.prop($c, "last_inbound_at")), "format", ["Y-m-d H:i"])], ["last_inbound_saved_at", R.call(F.optional(R.prop($c, "last_inbound_saved_at")), "format", ["Y-m-d H:i"])], ["inbound_problem", (F.filled(R.prop($c, "inbound_problem")) ? WhatsAppInbox.refusal(R.s(R.prop($c, "inbound_problem"))) : null)]);
  }
}
R.register(WhatsAppLinkHealth)
