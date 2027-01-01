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
if ((await this.wanted()) === $on) return R.m(["ok", true], ["changed", false], ["message", null]);
return (await DB.transaction((async () => {
const $row = (await Setting.query().updateOrCreate(R.m(["business_id", null], ["key", this.KEY]), R.m(["value", $on ? "1" : "0"])));
(await Activity.log("settings", ($on ? "واتساب — فُتح تفعيل الفوترة للتاجر بنفسه بعد إضافة بطاقته" : "واتساب — أُقفل تفعيل الفوترة للتاجر بنفسه، وعادت المراجعة لأبعاد"), R.m(["subject_type", "App\\Models\\Setting"], ["subject_id", R.prop($row, "id")])));
return R.m(["ok", true], ["changed", true], ["message", null]); })));
  }

  /** أيُكمل هذا الرقمُ وحده؟ — الحالُ وسببُه */
  static async mayFinish($row: any): Promise<boolean> {
return F.in_array(R.s((R.prop($row, "state") ?? WhatsAppBillingLock.UNVERIFIED)), R.l(WhatsAppBillingLock.UNVERIFIED, WhatsAppBillingLock.PENDING, WhatsAppBillingLock.RECHECK), true) && !this.REVIEWED.includes(R.prop($row, "code")) && (await this.on());
  }

  /** أيُعرض له الزرّ؟ — ومن قالت Meta إنّ حسابه بلا بطاقة يضيفها ويعود: تُقرأ من جديد ثمّ يُكمل */
  static async offers($row: any): Promise<boolean> {
return (await this.mayFinish($row)) || (R.same(R.prop($row, "state"), WhatsAppBillingLock.PROBLEM) && R.same(R.prop($row, "code"), WhatsAppOwnApp.NO_PAYMENT_METHOD) && (await this.on()));
  }

  /** بعد أن سُئلت Meta وكُتب جوابُها (WhatsAppBillingLock::request). null: يبقى لمراجعة أبعاد كما كان */
  static async finish($row: any, $c: any, $by: any): Promise<any> {
if (!(await this.mayFinish($row))) return null;
const $read = (await WhatsAppBillingLock.readForProof($c));
if (R.at($read, "refuted") != null || R.same((R.at(R.at(R.arr(R.prop($row, "facts")), "estimate"), "state") ?? null), WhatsAppPrices.COST_HIDDEN)) return null;
(await WhatsAppBillingLock.prove($row, $c, R.at($read, "billing"), $by, R.m(["kind", this.KIND], ["reference", null])));
return R.m(["ok", true], ["message", F.__("اكتمل الربط — يرسل رقمك الآن. إن ردّت Meta رسالة بسبب البطاقة يتوقف حتى تصلحها.")]);
  }
}
R.register(WhatsAppBillingSelf)
