// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Digits } from './Digits.js'
import { CrmMessage } from './CrmMessage.js'
import { Crm } from './Crm.js'
import { R, F } from '../../runtime/index.js'

export class CrmSignals {
  static fqcn = "App\\Support\\CrmSignals"
  static get INTENT(): any { return R.once(this, 'INTENT', () => R.m(["pricing", R.l("كم السعر", "كم سعر", "السعر كم", "بكم", "كم تكلفة", "كم الاشتراك", "الأسعار", "كم شهري", "كم سنوي", "price", "how much", "cost")], ["trial", R.l("أبي أجرب", "أريد أجرب", "تجربة", "أجرب", "نسخة تجريبية", "demo", "trial", "try it")], ["subscribe", R.l("كيف أشترك", "أبي أشترك", "أريد الاشتراك", "أقدر أبدأ", "نبدأ", "أرسل الرابط", "subscribe", "sign up", "get started")], ["demo", R.l("عرض تقديمي", "موعد", "نلتقي", "زيارة", "اجتماع", "meeting", "schedule")])) }
  static get OBJECTION(): any { return R.once(this, 'OBJECTION', () => R.m(["price", R.l("غالي", "غالية", "مرتفع", "كثير عليّ", "ما أقدر أدفع", "expensive", "too much")], ["competitor", R.l("عندي نظام", "أستخدم", "شركة ثانية", "بديل", "competitor", "another system")], ["missing_feature", R.l("ما فيه", "ما يدعم", "لا يدعم", "ناقص", "مو موجود", "doesn't support", "missing")], ["training", R.l("صعب", "ما أعرف أستخدم", "تدريب", "معقد", "complicated", "training")], ["migration", R.l("بياناتي", "أنقل", "تحويل البيانات", "migrate", "import my data")], ["timing", R.l("مو الحين", "بعدين", "لاحقًا", "مشغول", "later", "not now")], ["approval", R.l("أستشير", "شريكي", "المدير", "أخوي", "partner", "my boss")])) }
  static get HANDOFF(): any { return R.once(this, 'HANDOFF', () => R.l("أبي أكلم", "أكلم موظف", "أبي إنسان", "مو روبوت", "ما أبي رد آلي", "شكوى", "أشتكي", "استرجاع", "استرداد", "أسترد فلوسي", "محامي", "قانوني", "محكمة", "human", "real person", "speak to someone", "complaint", "refund", "lawyer")) }

  static fold($text: any): any {
$text = R.s($text); 
$text = Digits.western($text);
$text = (F.preg_replace("/[\\x{064B}-\\x{0652}\\x{0640}]/u", "", $text) ?? $text);
$text = F.strtr($text, R.m(["أ", "ا"], ["إ", "ا"], ["آ", "ا"], ["ى", "ي"], ["ة", "ه"], ["ؤ", "و"], ["ئ", "ي"]));
$text = (F.preg_replace("/\\s+/u", " ", $text) ?? $text);
return F.trim(F.mb_strtolower($text));
  }

  static intentLabel($key: any): any {
let _t1: any; $key = R.s($key); 
return F.__((_t1 = $key, (_t1 === "pricing") ? "سأل عن السعر" : (_t1 === "trial") ? "طلب تجربة" : (_t1 === "subscribe") ? "يريد الاشتراك" : (_t1 === "demo") ? "طلب موعدًا" : $key));
  }

  static match($folded: any, $needles: any, $original: any): any {
let $needle: any; $folded = R.s($folded); $original = R.s($original); 
L1: for (const [, v1] of R.each($needles)) {
$needle = v1;
if (F.str_contains($folded, CrmSignals.fold($needle))) {
return F.mb_substr(F.trim($original), 0, 140);
}
}
return null;
  }

  static async nextAction($lead: any, $signals: any = null): Promise<any> {
let $intentKeys: any; 
$signals = ($signals ?? (await CrmSignals.read($lead)));
$intentKeys = F.array_column(R.at($signals, "intent"), "key");
if ((R.at($signals, "handoff") != null)) {
return F.__("تواصل معه بنفسك — طلب إنسانًا أو ذكر شكوى.");
}
if (F.in_array("subscribe", $intentKeys, true)) {
return F.__("جاهزٌ للاشتراك — أنشئ متجره واربطه من زرّ «تحويل إلى عميل».");
}
if (F.in_array("trial", $intentKeys, true)) {
return F.__("طلب تجربة — انقله إلى مرحلة «تجربة» وزوّده بما يحتاج.");
}
if ((F.in_array("pricing", $intentKeys, true) && !R.t(R.prop($lead, "interested_plan_id")))) {
return F.__("سأل عن السعر — حدّد الباقة التي تناسبه في بياناته ثمّ أرسل تفاصيلها.");
}
if ((F.blank(R.prop($lead, "business_name")) || (R.prop($lead, "branches_count") == null))) {
return F.__("اسأله عن نشاطه وعدد فروعه — فبهما تُعرف الباقة المناسبة.");
}
if ((R.prop($lead, "next_follow_up_at") == null)) {
return F.__("اضبط موعد المتابعة القادمة — بلا موعدٍ يُنسى.");
}
return F.__("تابعه في موعده.");
  }

  static objectionLabel($key: any): any {
let _t1: any; $key = R.s($key); 
return F.__((_t1 = $key, (_t1 === "price") ? "السعر" : (_t1 === "competitor") ? "يستعمل نظامًا آخر" : (_t1 === "missing_feature") ? "ميزة ناقصة" : (_t1 === "training") ? "صعوبة الاستعمال والتدريب" : (_t1 === "migration") ? "نقل بياناته" : (_t1 === "timing") ? "ليس الوقت المناسب" : (_t1 === "approval") ? "يحتاج موافقة شريك" : $key));
  }

  static async read($lead: any): Promise<any> {
let $messages: any, $inbound: any, $intent: any, $objections: any, $handoff: any, $message: any, $text: any, $key: any, $needles: any, $quote: any, $last: any; 
$messages = (await R.call(R.call(R.call(CrmMessage.query().where("lead_id", R.prop($lead, "id")), "orderBy", ["id"]), "limit", [300]), "get", [R.l("direction", "body", "created_at")]));
$inbound = R.call($messages, "where", ["direction", CrmMessage.IN]);
$intent = R.l();
$objections = R.l();
$handoff = null;
L2: for (const [, v2] of R.each($inbound)) {
$message = v2;
$text = CrmSignals.fold(R.s(R.prop($message, "body")));
if (($text === "")) {
continue L2;
}
L3: for (const [k3, v3] of R.each(CrmSignals.INTENT)) {
$key = k3;
$needles = v3;
if ((!(R.at($intent, $key) != null) && R.t(($quote = CrmSignals.match($text, $needles, R.s(R.prop($message, "body"))))))) {
$intent = R.put($intent, [$key], R.m(["key", $key], ["label", CrmSignals.intentLabel($key)], ["quote", $quote]));
}
}
L4: for (const [k4, v4] of R.each(CrmSignals.OBJECTION)) {
$key = k4;
$needles = v4;
if ((!(R.at($objections, $key) != null) && R.t(($quote = CrmSignals.match($text, $needles, R.s(R.prop($message, "body"))))))) {
$objections = R.put($objections, [$key], R.m(["key", $key], ["label", Crm.lostReasonLabel((F.in_array($key, Crm.LOST_REASONS, true) ? $key : "other"))], ["quote", $quote]));
$objections = R.put($objections, [$key, "label"], R.cp(CrmSignals.objectionLabel($key)));
}
}
if ((($handoff == null) && R.t(($quote = CrmSignals.match($text, CrmSignals.HANDOFF, R.s(R.prop($message, "body"))))))) {
$handoff = $quote;
}
}
$last = R.call($inbound, "last", []);
return R.m(["intent", F.array_values(R.cp($intent))], ["objections", F.array_values(R.cp($objections))], ["handoff", $handoff], ["inbound", (await R.call($inbound, "count", []))], ["outbound", (await R.call(R.call($messages, "where", ["direction", CrmMessage.OUT]), "count", []))], ["lastInboundAt", R.call(F.optional(R.prop($last, "created_at")), "format", ["Y-m-d H:i"])]);
  }

  static async score($lead: any, $signals: any = null): Promise<any> {
let $reasons: any, $add: any, $intentKeys: any, $known: any, $field: any, $score: any, $r: any; 
$signals = ($signals ?? (await CrmSignals.read($lead)));
$reasons = R.l();
$add = (($label: any, $points: any): any => { $label = R.s($label); $points = R.int($points); $reasons = R.put($reasons, [R.NEXT], R.m(["label", $label], ["points", $points])); });
$intentKeys = F.array_column(R.at($signals, "intent"), "key");
if (F.in_array("subscribe", $intentKeys, true)) {
(await $add(F.__("طلب الاشتراك صراحةً"), 30));
}
if (F.in_array("trial", $intentKeys, true)) {
(await $add(F.__("طلب تجربة"), 20));
}
if (F.in_array("pricing", $intentKeys, true)) {
(await $add(F.__("سأل عن السعر"), 15));
}
if (F.in_array("demo", $intentKeys, true)) {
(await $add(F.__("طلب موعدًا أو عرضًا"), 10));
}
if ((R.cmp(R.at($signals, "inbound"), 3) >= 0)) {
(await $add(F.__("راسلنا :n مرّات", R.m(["n", R.at($signals, "inbound")])), 10));
} else if ((R.at($signals, "inbound") === 2)) {
(await $add(F.__("راسلنا مرّتين"), 5));
}
$known = 0;
L5: for (const [, v5] of R.each(R.l("business_name", "wilayat", "branches_count"))) {
$field = v5;
if (F.filled((await R.propd($lead, $field)))) {
(($known = R.num($known) + 1) - 1);
}
}
if ((R.cmp($known, 2) >= 0)) {
(await $add(F.__("بياناته شبه مكتملة"), 10));
}
if (R.t(R.prop($lead, "interested_plan_id"))) {
(await $add(F.__("حُدّدت باقةٌ يهتمّ بها"), 10));
}
if (!R.same(R.at($signals, "objections"), R.l())) {
(await $add(F.__("اعترض على شيء"), (-10)));
}
if ((R.t(R.prop($lead, "last_contact_at")) && R.t(R.call(R.prop($lead, "last_contact_at"), "lt", [R.call(F.now(), "subDays", [14])])))) {
(await $add(F.__("لم يكتب منذ أكثر من أسبوعين"), (-15)));
}
$score = 0;
L6: for (const [, v6] of R.each($reasons)) {
$r = v6;
$score = R.add($score, R.at($r, "points"));
}
return R.m(["score", F.max(0, F.min(100, R.cp($score)))], ["reasons", R.cp($reasons)]);
  }
}
R.register(CrmSignals)
