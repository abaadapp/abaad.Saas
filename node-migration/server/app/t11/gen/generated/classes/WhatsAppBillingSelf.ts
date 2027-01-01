/* eslint-disable */
// قرارُ المالك 2027-01-01: التاجرُ يُكمل وحده — يضيف بطاقته عند Meta ويعود فيعمل رقمُه بلا انتظار مراجعةٍ من أبعاد. في Node وحده.
//
// القفلُ نفسُه لا طريقٌ حوله: يُسأل Meta ما يُسأل عند المراجعة اليدويّة (WhatsAppBillingLock::confirm)، وما نقضته يقف. ولا يُفتح إلّا
// بمفتاح المنصّة وبعد تجربةٍ حقيقيّةٍ نجحت ولم تُلغَ. وما لم يُقرأ، أو أوقفته أبعاد أو تبدّل مالكُه، يبقى لمراجعتها.
// وبعد الفتح: رسالةٌ تردّها Meta للدفع تقفل هذا الرقم وحده، كسائر الأرقام المثبتة.
import { Activity } from './Activity.js'
import { Setting } from './Setting.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppBillingTrial } from './WhatsAppBillingTrial.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppPrices } from './WhatsAppPrices.js'
import { R, F, DB } from '../../runtime/index.js'

export class WhatsAppBillingSelf {
  static fqcn = "App\\Support\\WhatsAppBillingSelf"
  static get KEY(): any { return "whatsapp_billing_self" }
  /** نوعُ الدليل كما يُقرأ في مراجعة المنصّة: تأكيدُ التاجر لا فاتورة */
  static get KIND(): any { return "أكّده التاجر بنفسه — لم تُراجع فاتورة" }
  /** أسبابٌ لا يرفعها التاجرُ عن نفسه، ولو طلب التحقّق بعدها */
  static get REVIEWED(): any { return [WhatsAppBillingLock.REVOKED, WhatsAppBillingLock.OWNER_CHANGED, WhatsAppBillingLock.PARTNER_ADDED, WhatsAppBillingLock.COST_HIDDEN] }

  static async passed(): Promise<boolean> { return R.t((await R.call(R.call(WhatsAppBillingTrial.query().where("state", WhatsAppBillingTrial.PASSED), "whereNull", ["revoked_at"]), "exists", []))) }
  static async wanted(): Promise<boolean> { return R.same((await R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", this.KEY]), "orderByDesc", ["id"]), "value", ["value"])), "1") }
  static async on(): Promise<boolean> { return (await this.wanted()) && (await this.passed()) }
  static async state(): Promise<any> { return R.m(["on", (await this.on())], ["ready", (await this.passed())]) }

  static async set($on: any): Promise<any> {
if ($on && !(await this.passed())) return R.m(["ok", false], ["changed", false], ["message", F.__("سجّل نجاح تجربة حقيقية أولًا — بعدها يكمل التجار وحدهم.")]);
return (await DB.transaction((async () => {
// لا مفتاحَ فريدٌ على settings: ضغطتان معًا تكتبان صفّين، فيُغلق أحدُهما ويبقى الآخر. فواحدٌ في كلّ مرّة، والكتابةُ على كلّ ما وُجد
(await DB.select("select pg_advisory_xact_lock(hashtext('whatsapp-billing-self'))"));
if ((await this.wanted()) === $on) return R.m(["ok", true], ["changed", false], ["message", null]);
(await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", this.KEY]), "update", [R.m(["value", $on ? "1" : "0"])]));
const $row = (await R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", this.KEY]), "orderByDesc", ["id"]), "first", [])) ?? (await Setting.query().create(R.m(["business_id", null], ["key", this.KEY], ["value", $on ? "1" : "0"])));
(await Activity.log("settings", ($on ? "واتساب — فُتح تفعيل الفوترة للتاجر بنفسه بعد إضافة بطاقته" : "واتساب — أُقفل تفعيل الفوترة للتاجر بنفسه، وعادت المراجعة لأبعاد"), R.m(["subject_type", "App\\Models\\Setting"], ["subject_id", R.prop($row, "id")])));
return R.m(["ok", true], ["changed", true], ["message", null]); })));
  }

  /**
   * أوقفه ما يلزمه نظرُ أبعاد ولم تنظر بعد؟ — السبب. يُقرأ من السجلّ لا من رمز الصفّ: سببٌ لاحقٌ (بطاقةٌ أُزيلت) يكتب فوق الرمز،
   * ثمّ يزول فيبدو كأنّ الأوّل لم يكن. ولا يرفعه إلّا إثباتٌ من أبعاد بعده، لا تأكيدُ التاجر
   */
  static async held($row: any): Promise<string | null> {
if ($row == null) return null;
if (this.REVIEWED.includes(R.prop($row, "code"))) return R.s(R.prop($row, "code"));
const $last = (await DB.select("select event, code from whatsapp_billing_events where business_id = ? and waba_id = ? and ((event in ('recheck', 'problem') and code = any(string_to_array(?, ','))) or (event = 'confirmed' and coalesce(data->>'kind', '') <> ?)) order by id desc limit 1", R.l(R.prop($row, "business_id"), R.prop($row, "waba_id"), this.REVIEWED.join(","), this.KIND)));
const $one = R.at($last, 0) ?? null;
return $one != null && !R.same(R.prop($one, "event"), "confirmed") ? R.s(R.prop($one, "code")) : null;
  }

  /** حالُه بكلامه: ما أكّده التاجرُ لا يُقال عنه «مثبتة» */
  static confirmedBy($row: any): boolean { return R.same(R.prop($row, "state"), WhatsAppBillingLock.PROVEN) && R.same((R.at(R.arr(R.prop($row, "evidence")), "kind") ?? null), this.KIND) }
  static label($row: any, $label: any): any { return this.confirmedBy($row) ? F.__("يعمل بتأكيد التاجر") : $label }

  /** أيُكمل هذا الرقمُ وحده؟ — الحالُ وسببُه */
  static async mayFinish($row: any): Promise<boolean> {
return (await this.held($row)) == null && F.in_array(R.s((R.prop($row, "state") ?? WhatsAppBillingLock.UNVERIFIED)), R.l(WhatsAppBillingLock.UNVERIFIED, WhatsAppBillingLock.PENDING, WhatsAppBillingLock.RECHECK), true) && !R.same((R.at(R.at(R.arr(R.prop($row, "facts")), "estimate"), "state") ?? null), WhatsAppPrices.COST_HIDDEN) && (await this.on());
  }

  /** أيُعرض له الزرّ؟ — ومن قالت Meta إنّ حسابه بلا بطاقة يضيفها ويعود: تُقرأ من جديد ثمّ يُكمل */
  static async offers($row: any): Promise<boolean> {
// سُئلت Meta ولم تُجب عمّن يملك الحساب: ليس على التاجر شيء، ويراجعه أبعاد. ولا يُقال له «أضف بطاقتك» بلا نهاية
if (R.prop($row, "checked_at") != null && !R.t(WhatsAppBillingLock.known($row))) return false;
return (await this.mayFinish($row)) || (R.same(R.prop($row, "state"), WhatsAppBillingLock.PROBLEM) && R.same(R.prop($row, "code"), WhatsAppOwnApp.NO_PAYMENT_METHOD) && (await this.held($row)) == null && (await this.on()));
  }

  /** بعد أن سُئلت Meta وكُتب جوابُها (WhatsAppBillingLock::request). null: يبقى لمراجعة أبعاد كما كان */
  static async finish($row: any, $c: any, $by: any): Promise<any> {
if (!(await this.mayFinish($row))) return null;
const $read = (await WhatsAppBillingLock.readForProof($c));
if (R.at($read, "refuted") != null) return null;
// سؤالُ Meta ثوانٍ: ما أوقفته أبعاد أو رُدّ فيها يُقرأ من جديدٍ والصفُّ مقفل، فلا يُكتب فوقه
if ((await WhatsAppBillingLock.prove($row, $c, R.at($read, "billing"), $by, R.m(["kind", this.KIND], ["reference", null]), null, (($now: any) => this.mayFinish($now)))) == null) return null;
return R.m(["ok", true], ["message", F.__("اكتمل الربط — يرسل رقمك الآن. إن ردّت Meta رسالة بسبب البطاقة يتوقف حتى تصلحها.")]);
  }
}
R.register(WhatsAppBillingSelf)
